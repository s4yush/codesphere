package handlers

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"codesphere/config"
	"codesphere/executor"
	"codesphere/google"
	"codesphere/mailer"
	"codesphere/middleware"
	"codesphere/turnstile"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Handler struct {
	DB         *pgxpool.Pool
	Cfg        *config.Config
	Runner     *executor.Runner
	Mailer     *mailer.Mailer
	Google     *google.Client
	Turnstile  *turnstile.Client
	loginFails *middleware.Limiter
	resetLimit *middleware.Limiter
	mailLimit  *middleware.Limiter
}

func New(db *pgxpool.Pool, cfg *config.Config, runner *executor.Runner, mail *mailer.Mailer) *Handler {
	return &Handler{
		DB:         db,
		Cfg:        cfg,
		Runner:     runner,
		Mailer:     mail,
		Google:     google.New(cfg.GoogleClientID, cfg.GoogleClientSecret, cfg.GoogleRedirectURL),
		Turnstile:  turnstile.New(cfg.TurnstileSiteKey, cfg.TurnstileSecretKey),
		loginFails: middleware.NewLimiter(5, 15*time.Minute),
		resetLimit: middleware.NewLimiter(3, time.Hour),
		mailLimit:  middleware.NewLimiter(3, time.Hour),
	}
}

func pgCode(err error) string {
	var pe *pgconn.PgError
	if errors.As(err, &pe) {
		return pe.Code
	}
	return ""
}

func serverError(w http.ResponseWriter, err error) {
	log.Printf("error: %v", err)
	utils.Error(w, http.StatusInternalServerError, "internal server error")
}

func (h *Handler) IsAdmin(ctx context.Context, id int64) (bool, error) {
	var role string
	err := h.DB.QueryRow(ctx, `SELECT role FROM users WHERE id = $1`, id).Scan(&role)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	return role == "admin", err
}

func (h *Handler) Health(w http.ResponseWriter, r *http.Request) {
	if err := h.DB.Ping(r.Context()); err != nil {
		utils.Error(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	utils.JSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) Languages(w http.ResponseWriter, r *http.Request) {
	utils.JSON(w, http.StatusOK, executor.List())
}

func (h *Handler) allowed(w http.ResponseWriter, r *http.Request) bool {
	id, _ := middleware.IdentityFrom(r.Context())
	var blocked, verified bool
	err := h.DB.QueryRow(r.Context(), `SELECT is_blocked, email_verified_at IS NOT NULL FROM users WHERE id = $1`, id.ID).Scan(&blocked, &verified)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusUnauthorized, "account not found")
		return false
	}
	if err != nil {
		serverError(w, err)
		return false
	}
	if blocked {
		utils.Error(w, http.StatusForbidden, "this account is disabled")
		return false
	}
	if h.Cfg.RequireVerify && !verified {
		utils.Error(w, http.StatusForbidden, "verify your email address first")
		return false
	}
	return true
}
