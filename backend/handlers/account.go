package handlers

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"codesphere/middleware"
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

type profileRequest struct {
	Public bool `json:"public"`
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
	if _, err := tx.Exec(r.Context(), `UPDATE users SET password_hash = $2 WHERE id = $1`, userID, string(hash)); err != nil {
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
	if _, err := h.DB.Exec(r.Context(), `UPDATE users SET profile_public = $2 WHERE id = $1`, id.ID, in.Public); err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
