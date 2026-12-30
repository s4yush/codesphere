package handlers

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

const (
	resetTTL  = time.Hour
	verifyTTL = 24 * time.Hour
)

type forgotRequest struct {
	botFields
	Email string `json:"email"`
}

type resetRequest struct {
	Token    string `json:"token"`
	Password string `json:"password"`
}

type tokenRequest struct {
	Token string `json:"token"`
}

// A missing field keeps its saved value.
type profileRequest struct {
	Public   *bool   `json:"public"`
	Bio      *string `json:"bio"`
	Location *string `json:"location"`
	Website  *string `json:"website"`
	Github   *string `json:"github"`
	Country  *string `json:"country"`
	FullName *string `json:"fullName"`
	Work     *string `json:"work"`
	Linkedin *string `json:"linkedin"`
}

type passwordRequest struct {
	Current  string `json:"current"`
	Password string `json:"password"`
}

type usernameRequest struct {
	Username string `json:"username"`
}

func hashToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func validToken(raw string) bool {
	if len(raw) != 64 {
		return false
	}
	_, err := hex.DecodeString(raw)
	return err == nil
}

func (h *Handler) issueToken(ctx context.Context, userID int64, kind string, ttl time.Duration) (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	raw := hex.EncodeToString(buf)
	if _, err := h.DB.Exec(ctx, `DELETE FROM email_tokens WHERE user_id = $1 AND kind = $2 AND used_at IS NULL`, userID, kind); err != nil {
		return "", err
	}
	_, err := h.DB.Exec(ctx,
		`INSERT INTO email_tokens (user_id, kind, token_hash, expires_at) VALUES ($1, $2, $3, now() + make_interval(secs => $4))`,
		userID, kind, hashToken(raw), ttl.Seconds())
	return raw, err
}

func (h *Handler) sendToken(userID int64, email, kind string) {
	if !h.Mailer.Enabled() {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	ttl, path, subject, intro := verifyTTL, "/verify-email", "Verify your CodeSphere email", "Open this link to verify your email address:"
	if kind == "reset" {
		ttl, path, subject, intro = resetTTL, "/reset-password", "Reset your CodeSphere password", "Open this link to choose a new password:"
	}
	raw, err := h.issueToken(ctx, userID, kind, ttl)
	if err != nil {
		log.Printf("token: %v", err)
		return
	}
	body := intro + "\n\n" + h.Cfg.AllowedOrigin + path + "?token=" + raw + "\n\nThe link works once and expires. If you did not ask for this, ignore this message.\n"
	if err := h.Mailer.Send(email, subject, body); err != nil {
		log.Printf("mail: %v", err)
	}
}

func (h *Handler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	var in forgotRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	if looksAutomated(in.botFields, 0) {
		utils.Error(w, http.StatusBadRequest, "could not process this request")
		return
	}
	if !h.Mailer.Enabled() {
		utils.Error(w, http.StatusServiceUnavailable, "password reset by email is not available")
		return
	}
	reply := map[string]string{"message": "If an account exists for this email, a reset link has been sent."}
	email := strings.ToLower(strings.TrimSpace(in.Email))
	if email == "" || len(email) > 254 || !h.resetLimit.Allow(email) {
		utils.JSON(w, http.StatusAccepted, reply)
		return
	}
	var id int64
	var blocked bool
	err := h.DB.QueryRow(r.Context(), `SELECT id, is_blocked FROM users WHERE lower(email) = $1`, email).Scan(&id, &blocked)
	if err == nil && !blocked {
		go h.sendToken(id, email, "reset")
	} else if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		log.Printf("forgot: %v", err)
	}
	utils.JSON(w, http.StatusAccepted, reply)
}

func (h *Handler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	var in resetRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	if !validToken(in.Token) {
		utils.Error(w, http.StatusBadRequest, "this reset link is invalid or has expired")
		return
	}
	tx, err := h.DB.Begin(r.Context())
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(r.Context())

	var tokenID, userID int64
	var username, email string
	err = tx.QueryRow(r.Context(),
		`SELECT t.id, t.user_id, u.username, u.email
		 FROM email_tokens t JOIN users u ON u.id = t.user_id
		 WHERE t.token_hash = $1 AND t.kind = 'reset' AND t.used_at IS NULL AND t.expires_at > now()
		 FOR UPDATE OF t`, hashToken(in.Token)).Scan(&tokenID, &userID, &username, &email)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusBadRequest, "this reset link is invalid or has expired")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if msg := weakPassword(in.Password, username, email); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcryptCost)
	if err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(), `UPDATE users SET password_hash = $2, session_version = session_version + 1 WHERE id = $1`, userID, string(hash)); err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(), `UPDATE email_tokens SET used_at = now() WHERE id = $1`, tokenID); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	h.loginFails.Reset(strings.ToLower(email))
	h.loginFails.Reset(strings.ToLower(username))
	middleware.ClearSession(w, h.Cfg.CookieSecure)
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) VerifyEmail(w http.ResponseWriter, r *http.Request) {
	var in tokenRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	if !validToken(in.Token) {
		utils.Error(w, http.StatusBadRequest, "this verification link is invalid or has expired")
		return
	}
	tx, err := h.DB.Begin(r.Context())
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(r.Context())
	var tokenID, userID int64
	err = tx.QueryRow(r.Context(),
		`SELECT id, user_id FROM email_tokens
		 WHERE token_hash = $1 AND kind = 'verify' AND used_at IS NULL AND expires_at > now() FOR UPDATE`,
		hashToken(in.Token)).Scan(&tokenID, &userID)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusBadRequest, "this verification link is invalid or has expired")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(), `UPDATE users SET email_verified_at = now() WHERE id = $1`, userID); err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(), `UPDATE email_tokens SET used_at = now() WHERE id = $1`, tokenID); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) ResendVerification(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var email string
	var verified bool
	if err := h.DB.QueryRow(r.Context(), `SELECT email, email_verified_at IS NOT NULL FROM users WHERE id = $1`, id.ID).Scan(&email, &verified); err != nil {
		serverError(w, err)
		return
	}
	if verified {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if !h.Mailer.Enabled() {
		utils.Error(w, http.StatusServiceUnavailable, "email sending is not available")
		return
	}
	if !h.mailLimit.Allow("u" + email) {
		utils.Error(w, http.StatusTooManyRequests, "too many emails requested, try again later")
		return
	}
	go h.sendToken(id.ID, email, "verify")
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in profileRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	if message := profileText(&in); message != "" {
		utils.Error(w, http.StatusBadRequest, message)
		return
	}
	u, err := scanUser(h.DB.QueryRow(r.Context(),
		`UPDATE users SET profile_public = COALESCE($2, profile_public), bio = COALESCE($3, bio), location = COALESCE($4, location),
		        website = COALESCE($5, website), github = COALESCE($6, github), country = COALESCE($7, country),
		        full_name = COALESCE($8, full_name), work = COALESCE($9, work), linkedin = COALESCE($10, linkedin)
		 WHERE id = $1 RETURNING `+userColumns, id.ID, in.Public, in.Bio, in.Location, in.Website, in.Github,
		in.Country, in.FullName, in.Work, in.Linkedin))
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, u)
}

// knowsPassword checks the password of someone who is logged in, before a change that cannot be taken back.
func (h *Handler) knowsPassword(w http.ResponseWriter, u models.User, password string) bool {
	attempts := "password:" + strconv.FormatInt(u.ID, 10)
	if h.loginFails.Blocked(attempts) {
		w.Header().Set("Retry-After", "900")
		utils.Error(w, http.StatusTooManyRequests, "too many failed attempts, try again in 15 minutes")
		return false
	}
	if len(password) > 72 || bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(password)) != nil {
		h.loginFails.Hit(attempts)
		utils.Error(w, http.StatusBadRequest, "the current password is wrong")
		return false
	}
	h.loginFails.Reset(attempts)
	return true
}

// ChangePassword also ends every other session of the account. Accounts made with Google have
// no password yet, so they can add one without giving a current one.
func (h *Handler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in passwordRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	u, err := h.userByID(r.Context(), id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	if u.HasPassword {
		if !h.knowsPassword(w, u, in.Current) {
			return
		}
		if in.Password == in.Current {
			utils.Error(w, http.StatusBadRequest, "the new password must be different")
			return
		}
	}
	if msg := weakPassword(in.Password, u.Username, u.Email); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcryptCost)
	if err != nil {
		serverError(w, err)
		return
	}
	tx, err := h.DB.Begin(r.Context())
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(r.Context())
	u, err = scanUser(tx.QueryRow(r.Context(),
		`UPDATE users SET password_hash = $2, session_version = session_version + 1 WHERE id = $1 RETURNING `+userColumns,
		id.ID, string(hash)))
	if err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(), `DELETE FROM email_tokens WHERE user_id = $1 AND kind = 'reset' AND used_at IS NULL`, id.ID); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	h.startSession(w, r, http.StatusOK, u)
}

// EndOtherSessions logs the account out everywhere except in the browser that asked.
func (h *Handler) EndOtherSessions(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	u, err := scanUser(h.DB.QueryRow(r.Context(),
		`UPDATE users SET session_version = session_version + 1 WHERE id = $1 RETURNING `+userColumns, id.ID))
	if err != nil {
		serverError(w, err)
		return
	}
	h.startSession(w, r, http.StatusOK, u)
}

func (h *Handler) ChangeUsername(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in usernameRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	in.Username = strings.TrimSpace(in.Username)
	if !usernamePattern.MatchString(in.Username) {
		utils.Error(w, http.StatusBadRequest, "username must be 3 to 32 characters: letters, numbers and underscore")
		return
	}
	if offensiveName(in.Username) {
		utils.Error(w, http.StatusBadRequest, "choose another username")
		return
	}
	u, err := scanUser(h.DB.QueryRow(r.Context(),
		`UPDATE users SET username = $2, needs_username = FALSE WHERE id = $1 RETURNING `+userColumns, id.ID, in.Username))
	if pgCode(err) == "23505" {
		utils.Error(w, http.StatusConflict, "this username is taken")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, u)
}

type deleteAccountRequest struct {
	Password string `json:"password"`
	Username string `json:"username"`
}

// DeleteAccount removes the account with everything that belongs to it: the database deletes submissions,
// notes, posts and the rest together with the user. Accounts without a password confirm with their username.
func (h *Handler) DeleteAccount(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in deleteAccountRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	u, err := h.userByID(r.Context(), id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	if u.Role == "admin" {
		utils.Error(w, http.StatusBadRequest, "an administrator cannot delete this account, another administrator has to make it a normal one first")
		return
	}
	if u.HasPassword {
		if !h.knowsPassword(w, u, in.Password) {
			return
		}
	} else if !strings.EqualFold(strings.TrimSpace(in.Username), u.Username) {
		utils.Error(w, http.StatusBadRequest, "type your username to confirm")
		return
	}
	if _, err := h.DB.Exec(r.Context(), `DELETE FROM users WHERE id = $1 AND role <> 'admin'`, u.ID); err != nil {
		serverError(w, err)
		return
	}
	middleware.ClearSession(w, h.Cfg.CookieSecure)
	w.WriteHeader(http.StatusNoContent)
}
