package handlers

import (
	"errors"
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
	Username string `json:"username"`
	Email    string `json:"email"`
	Password string `json:"password"`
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

func (h *Handler) startSession(w http.ResponseWriter, status int, u models.User) {
	token, err := middleware.Sign([]byte(h.Cfg.JWTSecret), u.ID, u.Role, h.Cfg.TokenTTL)
	if err != nil {
		serverError(w, err)
		return
	}
	middleware.SetSession(w, token, h.Cfg.TokenTTL, h.Cfg.CookieSecure)
	utils.JSON(w, status, u)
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
	if addr, err := mail.ParseAddress(in.Email); err != nil || addr.Address != in.Email || len(in.Email) > 254 {
		utils.Error(w, http.StatusBadRequest, "enter a valid email address")
		return
	}
	if msg := weakPassword(in.Password, in.Username, in.Email); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcryptCost)
	if err != nil {
		serverError(w, err)
		return
	}
	var u models.User
	err = h.DB.QueryRow(r.Context(),
		`INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3)
		 RETURNING id, username, email, role, created_at, email_verified_at IS NOT NULL, profile_public`,
		in.Username, in.Email, string(hash)).Scan(&u.ID, &u.Username, &u.Email, &u.Role, &u.CreatedAt, &u.EmailVerified, &u.ProfilePublic)
	if pgCode(err) == "23505" {
		utils.Error(w, http.StatusConflict, "username or email is already registered")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	go h.sendToken(u.ID, u.Email, "verify")
	h.startSession(w, http.StatusCreated, u)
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
	var u models.User
	err := h.DB.QueryRow(r.Context(),
		`SELECT id, username, email, role, created_at, password_hash, email_verified_at IS NOT NULL, profile_public, is_blocked FROM users
		 WHERE lower(email) = $1 OR lower(username) = $1 LIMIT 1`,
		identifier).Scan(&u.ID, &u.Username, &u.Email, &u.Role, &u.CreatedAt, &u.PasswordHash, &u.EmailVerified, &u.ProfilePublic, &u.Blocked)
	if errors.Is(err, pgx.ErrNoRows) {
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
	h.startSession(w, http.StatusOK, u)
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	middleware.ClearSession(w, h.Cfg.CookieSecure)
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var u models.User
	err := h.DB.QueryRow(r.Context(),
		`SELECT id, username, email, role, created_at, email_verified_at IS NOT NULL, profile_public, is_blocked FROM users WHERE id = $1`, id.ID,
	).Scan(&u.ID, &u.Username, &u.Email, &u.Role, &u.CreatedAt, &u.EmailVerified, &u.ProfilePublic, &u.Blocked)
	if errors.Is(err, pgx.ErrNoRows) {
		middleware.ClearSession(w, h.Cfg.CookieSecure)
		utils.Error(w, http.StatusUnauthorized, "account not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if u.Blocked {
		middleware.ClearSession(w, h.Cfg.CookieSecure)
		utils.Error(w, http.StatusForbidden, "this account is disabled")
		return
	}
	utils.JSON(w, http.StatusOK, u)
}
