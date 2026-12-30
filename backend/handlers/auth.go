package handlers

import (
	"context"
	"errors"
	"log"
	"net/http"
	"net/mail"
	"regexp"
	"strings"
	"time"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

const bcryptCost = 12

var (
	usernamePattern = regexp.MustCompile(`^[A-Za-z0-9_]{3,32}$`)
	dummyHash, _    = bcrypt.GenerateFromPassword([]byte("codesphere-dummy"), bcryptCost)
	commonPasswords = map[string]bool{
		"password": true, "password1": true, "password12": true, "password123": true, "passw0rd123": true,
		"1234567890": true, "12345678910": true, "0123456789": true, "qwertyuiop": true, "qwerty12345": true,
		"1q2w3e4r5t": true, "iloveyou123": true, "letmein1234": true, "admin12345": true, "welcome123": true,
		"codesphere": true, "codesphere1": true, "abcdefghij": true, "aaaaaaaaaa": true,
	}
)

type botFields struct {
	Website   string `json:"website"`
	StartedAt int64  `json:"startedAt"`
}

type registerRequest struct {
	botFields
	Username   string `json:"username"`
	Email      string `json:"email"`
	Password   string `json:"password"`
	HumanCheck string `json:"humanCheck"`
}

type loginRequest struct {
	botFields
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
}

func looksAutomated(b botFields, minAge time.Duration) bool {
	if b.Website != "" {
		return true
	}
	if minAge == 0 {
		return false
	}
	if b.StartedAt == 0 {
		return true
	}
	// StartedAt comes from the visitor's clock, which can run ahead of ours.
	age := time.Since(time.UnixMilli(b.StartedAt))
	return (age >= 0 && age < minAge) || age.Abs() > 24*time.Hour
}

func weakPassword(password, username, email string) string {
	lower := strings.ToLower(password)
	switch {
	case len(password) < 10:
		return "password must be at least 10 characters"
	case len(password) > 72:
		return "password must be at most 72 characters"
	case commonPasswords[lower]:
		return "this password is too common"
	case lower == strings.ToLower(username) || lower == strings.ToLower(email) || lower == strings.ToLower(strings.Split(email, "@")[0]):
		return "password must not match your username or email"
	}
	return ""
}

func offensiveName(name string) bool { return utils.Offensive(strings.ReplaceAll(name, "_", " ")) }

const userColumns = `id, username, email, role, created_at, email_verified_at IS NOT NULL, profile_public,
	is_blocked, password_hash, google_id IS NOT NULL, session_version, bio, location, website, github,
	avatar, needs_username, country, full_name, work, linkedin`

func scanUser(row pgx.Row) (models.User, error) {
	var u models.User
	err := row.Scan(&u.ID, &u.Username, &u.Email, &u.Role, &u.CreatedAt, &u.EmailVerified, &u.ProfilePublic,
		&u.Blocked, &u.PasswordHash, &u.GoogleConnected, &u.SessionVersion, &u.Bio, &u.Location, &u.Website, &u.Github,
		&u.Avatar, &u.NeedsUsername, &u.Country, &u.FullName, &u.Work, &u.Linkedin)
	u.HasPassword = u.PasswordHash != ""
	return u, err
}

func (h *Handler) userByID(ctx context.Context, id int64) (models.User, error) {
	return scanUser(h.DB.QueryRow(ctx, `SELECT `+userColumns+` FROM users WHERE id = $1`, id))
}

// CheckSession ends sessions that are older than the last password change or belong to a blocked account.
func (h *Handler) CheckSession(ctx context.Context, id int64, version int) error {
	var current int
	var blocked bool
	err := h.DB.QueryRow(ctx, `SELECT session_version, is_blocked FROM users WHERE id = $1`, id).Scan(&current, &blocked)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return middleware.ErrSessionEnded
	case err != nil:
		return err
	case blocked:
		return middleware.ErrBlocked
	case current != version:
		return middleware.ErrSessionEnded
	}
	return nil
}

// appTTL is how long the phone app stays logged in without being opened. Every start renews it.
const appTTL = 90 * 24 * time.Hour

func (h *Handler) setSession(w http.ResponseWriter, r *http.Request, u models.User) error {
	app := middleware.FromApp(r.Context())
	ttl := h.Cfg.TokenTTL
	if app {
		ttl = appTTL
	}
	token, err := middleware.Sign([]byte(h.Cfg.JWTSecret), u.ID, u.Role, u.SessionVersion, ttl)
	if err != nil {
		return err
	}
	if app {
		w.Header().Set(middleware.SessionHeader, token)
		return nil
	}
	middleware.SetSession(w, token, h.Cfg.TokenTTL, h.Cfg.CookieSecure)
	return nil
}

func (h *Handler) startSession(w http.ResponseWriter, r *http.Request, status int, u models.User) {
	if err := h.setSession(w, r, u); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, status, u)
}

// AuthOptions tells the page which ways of signing up this site offers.
func (h *Handler) AuthOptions(w http.ResponseWriter, r *http.Request) {
	siteKey := ""
	if h.Turnstile.Enabled() {
		siteKey = h.Turnstile.SiteKey
	}
	utils.JSON(w, http.StatusOK, map[string]any{
		"google":    h.Google.Enabled(),
		"email":     h.Mailer.Enabled(),
		"turnstile": siteKey,
	})
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var in registerRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	if looksAutomated(in.botFields, 3*time.Second) {
		utils.Error(w, http.StatusBadRequest, "could not process this request, reload the page and try again")
		return
	}
	in.Username = strings.TrimSpace(in.Username)
	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	if !usernamePattern.MatchString(in.Username) {
		utils.Error(w, http.StatusBadRequest, "username must be 3 to 32 characters: letters, numbers and underscore")
		return
	}
	if offensiveName(in.Username) {
		utils.Error(w, http.StatusBadRequest, "choose another username")
		return
	}
	if addr, err := mail.ParseAddress(in.Email); err != nil || addr.Address != in.Email || len(in.Email) > 254 {
		utils.Error(w, http.StatusBadRequest, "enter a valid email address")
		return
	}
	if msg := weakPassword(in.Password, in.Username, in.Email); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	if h.Turnstile.Enabled() {
		human, err := h.Turnstile.Verify(r.Context(), in.HumanCheck)
		if err != nil {
			log.Printf("turnstile: %v", err)
			utils.Error(w, http.StatusServiceUnavailable, "the human check is not available right now, try again in a minute")
			return
		}
		if !human {
			utils.Error(w, http.StatusBadRequest, "the human check failed or expired, try it again")
			return
		}
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcryptCost)
	if err != nil {
		serverError(w, err)
		return
	}
	u, err := scanUser(h.DB.QueryRow(r.Context(),
		`INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING `+userColumns,
		in.Username, in.Email, string(hash)))
	if pgCode(err) == "23505" {
		utils.Error(w, http.StatusConflict, "username or email is already registered")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	go h.sendToken(u.ID, u.Email, "verify")
	h.startSession(w, r, http.StatusCreated, u)
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var in loginRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	if looksAutomated(in.botFields, 0) {
		utils.Error(w, http.StatusBadRequest, "could not process this request, reload the page and try again")
		return
	}
	identifier := strings.ToLower(strings.TrimSpace(in.Identifier))
	if identifier == "" || len(identifier) > 254 || len(in.Password) > 72 {
		utils.Error(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if h.loginFails.Blocked(identifier) {
		w.Header().Set("Retry-After", "900")
		utils.Error(w, http.StatusTooManyRequests, "too many failed attempts, try again in 15 minutes")
		return
	}
	u, err := scanUser(h.DB.QueryRow(r.Context(),
		`SELECT `+userColumns+` FROM users WHERE lower(email) = $1 OR lower(username) = $1 LIMIT 1`, identifier))
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !u.HasPassword) {
		_ = bcrypt.CompareHashAndPassword(dummyHash, []byte(in.Password))
		h.loginFails.Hit(identifier)
		utils.Error(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(in.Password)) != nil {
		h.loginFails.Hit(identifier)
		utils.Error(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	h.loginFails.Reset(identifier)
	if u.Blocked {
		utils.Error(w, http.StatusForbidden, "this account is disabled")
		return
	}
	h.startSession(w, r, http.StatusOK, u)
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	middleware.ClearSession(w, h.Cfg.CookieSecure)
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	u, err := h.userByID(r.Context(), id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	if middleware.FromApp(r.Context()) {
		h.startSession(w, r, http.StatusOK, u)
		return
	}
	utils.JSON(w, http.StatusOK, u)
}
