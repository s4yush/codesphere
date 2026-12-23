package routes

import (
	"net/http"
	"time"

	"codesphere/config"
	"codesphere/handlers"
	"codesphere/middleware"
)

func New(h *handlers.Handler, cfg *config.Config) http.Handler {
	secret := []byte(cfg.JWTSecret)
	auth := middleware.Auth(secret)
	optional := middleware.OptionalAuth(secret)
	requireAdmin := middleware.RequireAdmin(h.IsAdmin)

	byIP := func(max int, window time.Duration) func(http.Handler) http.Handler {
		return middleware.NewLimiter(max, window).Middleware(middleware.IPKey(cfg.TrustProxy))
	}
	byUser := func(max int, window time.Duration) func(http.Handler) http.Handler {
		return middleware.NewLimiter(max, window).Middleware(middleware.UserKey)
	}

	loginLimit := byIP(20, 10*time.Minute)
	registerLimit := byIP(10, time.Hour)
	forgotLimit := byIP(10, time.Hour)
	pageViewLimit := byIP(120, time.Minute)
	runLimit := byUser(30, time.Minute)
	submitLimit := byUser(15, time.Minute)
	adminLimit := byUser(300, time.Minute)

	user := func(f http.HandlerFunc) http.Handler { return auth(f) }
	admin := func(f http.HandlerFunc) http.Handler { return auth(adminLimit(requireAdmin(f))) }

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", h.Health)
	mux.HandleFunc("GET /api/languages", h.Languages)
	mux.HandleFunc("GET /api/categories", h.Categories)
	mux.HandleFunc("GET /api/leaderboard", h.Leaderboard)
	mux.Handle("POST /api/analytics/pageview", pageViewLimit(http.HandlerFunc(h.PageView)))
	mux.Handle("POST /api/auth/register", registerLimit(http.HandlerFunc(h.Register)))
	mux.Handle("POST /api/auth/login", loginLimit(http.HandlerFunc(h.Login)))
	mux.HandleFunc("POST /api/auth/logout", h.Logout)
	mux.Handle("GET /api/auth/me", user(h.Me))
	mux.Handle("GET /api/problems", optional(http.HandlerFunc(h.ListProblems)))
	mux.Handle("GET /api/problems/{slug}", optional(http.HandlerFunc(h.GetProblem)))
	mux.Handle("POST /api/problems/{slug}/run", auth(runLimit(http.HandlerFunc(h.RunCode))))
	mux.Handle("POST /api/problems/{slug}/submit", auth(submitLimit(http.HandlerFunc(h.Submit))))
	mux.Handle("GET /api/submissions", user(h.MySubmissions))
	mux.Handle("GET /api/submissions/{id}", user(h.SubmissionDetail))
	mux.HandleFunc("GET /api/tags", h.Tags)
	mux.HandleFunc("GET /api/daily", h.Daily)
	mux.HandleFunc("GET /api/users/{username}", h.PublicProfile)
	mux.Handle("PUT /api/problems/{slug}/bookmark", user(h.AddBookmark))
	mux.Handle("DELETE /api/problems/{slug}/bookmark", user(h.RemoveBookmark))
	mux.Handle("PUT /api/auth/profile", user(h.UpdateProfile))
	mux.Handle("POST /api/auth/forgot-password", forgotLimit(http.HandlerFunc(h.ForgotPassword)))
	mux.Handle("POST /api/auth/reset-password", forgotLimit(http.HandlerFunc(h.ResetPassword)))
	mux.Handle("POST /api/auth/verify-email", forgotLimit(http.HandlerFunc(h.VerifyEmail)))
	mux.Handle("POST /api/auth/resend-verification", user(h.ResendVerification))
	mux.Handle("GET /api/dashboard", user(h.Dashboard))

	mux.Handle("GET /api/admin/problems", admin(h.AdminListProblems))
	mux.Handle("POST /api/admin/problems", admin(h.AdminCreateProblem))
	mux.Handle("GET /api/admin/problems/{id}", admin(h.AdminGetProblem))
	mux.Handle("PUT /api/admin/problems/{id}", admin(h.AdminUpdateProblem))
	mux.Handle("DELETE /api/admin/problems/{id}", admin(h.AdminDeleteProblem))
	mux.Handle("POST /api/admin/problems/{id}/verify", admin(h.AdminVerify))
	mux.Handle("POST /api/admin/categories", admin(h.AdminCreateCategory))
	mux.Handle("DELETE /api/admin/categories/{id}", admin(h.AdminDeleteCategory))
	mux.Handle("GET /api/admin/traffic", admin(h.AdminTraffic))
	mux.Handle("POST /api/admin/import", admin(h.AdminImport))
	mux.Handle("GET /api/admin/users", admin(h.AdminUsers))
	mux.Handle("PUT /api/admin/users/{id}", admin(h.AdminUpdateUser))
	mux.Handle("GET /api/admin/stats", admin(h.AdminStats))

	return middleware.Chain(mux,
		middleware.Recover,
		middleware.Logger,
		middleware.SecurityHeaders(cfg.CookieSecure),
		middleware.CORS(cfg.AllowedOrigin),
		byIP(600, time.Minute),
		middleware.CSRF(cfg.AllowedOrigin),
	)
}
