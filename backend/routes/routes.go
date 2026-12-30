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
	auth := middleware.Auth(secret, h.CheckSession)
	optional := middleware.OptionalAuth(secret, h.CheckSession)
	requireAdmin := middleware.RequireAdmin(h.IsAdmin)

	byIP := func(max int, window time.Duration) func(http.Handler) http.Handler {
		return middleware.NewLimiter(max, window).Middleware(middleware.IPKey(cfg.TrustProxy))
	}
	byUser := func(max int, window time.Duration) func(http.Handler) http.Handler {
		return middleware.NewLimiter(max, window).Middleware(middleware.UserKey)
	}

	loginLimit := byIP(20, 10*time.Minute)
	googleLimit := byIP(40, 10*time.Minute)
	registerLimit := byIP(10, time.Hour)
	forgotLimit := byIP(10, time.Hour)
	pageViewLimit := byIP(120, time.Minute)
	runLimit := byUser(30, time.Minute)
	submitLimit := byUser(15, time.Minute)
	accountLimit := byUser(20, time.Hour)
	threadLimit := byUser(10, time.Hour)
	commentLimit := byUser(30, 10*time.Minute)
	editLimit := byUser(60, 10*time.Minute)
	voteLimit := byUser(60, time.Minute)
	reportLimit := byUser(20, time.Hour)
	mockLimit := byUser(20, time.Hour)
	noteLimit := byUser(60, time.Minute)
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
	mux.HandleFunc("GET /api/avatars/{name}", h.Avatar)
	mux.Handle("PUT /api/problems/{slug}/bookmark", user(h.AddBookmark))
	mux.Handle("DELETE /api/problems/{slug}/bookmark", user(h.RemoveBookmark))
	mux.Handle("GET /api/problems/{slug}/note", user(h.GetNote))
	mux.Handle("PUT /api/problems/{slug}/note", auth(noteLimit(http.HandlerFunc(h.SaveNote))))
	mux.Handle("GET /api/streak", user(h.Streak))
	mux.Handle("GET /api/submissions/{id}/speed", user(h.SubmissionSpeed))
	mux.Handle("PUT /api/auth/profile", auth(editLimit(http.HandlerFunc(h.UpdateProfile))))
	mux.Handle("POST /api/auth/forgot-password", forgotLimit(http.HandlerFunc(h.ForgotPassword)))
	mux.Handle("POST /api/auth/reset-password", forgotLimit(http.HandlerFunc(h.ResetPassword)))
	mux.Handle("POST /api/auth/verify-email", forgotLimit(http.HandlerFunc(h.VerifyEmail)))
	mux.Handle("POST /api/auth/resend-verification", user(h.ResendVerification))
	mux.Handle("GET /api/dashboard", user(h.Dashboard))

	mux.HandleFunc("GET /api/auth/options", h.AuthOptions)
	mux.Handle("GET /api/auth/google/start", googleLimit(optional(http.HandlerFunc(h.GoogleStart))))
	mux.Handle("GET /api/auth/google/callback", googleLimit(http.HandlerFunc(h.GoogleCallback)))
	mux.Handle("POST /api/auth/app", googleLimit(http.HandlerFunc(h.AppSession)))
	mux.Handle("DELETE /api/auth/google", user(h.DisconnectGoogle))
	mux.Handle("PUT /api/auth/password", auth(accountLimit(http.HandlerFunc(h.ChangePassword))))
	mux.Handle("PUT /api/auth/username", auth(accountLimit(http.HandlerFunc(h.ChangeUsername))))
	mux.Handle("PUT /api/auth/avatar", auth(accountLimit(http.HandlerFunc(h.SaveAvatar))))
	mux.Handle("DELETE /api/auth/avatar", auth(accountLimit(http.HandlerFunc(h.RemoveAvatar))))
	mux.Handle("POST /api/auth/end-other-sessions", auth(accountLimit(http.HandlerFunc(h.EndOtherSessions))))

	mux.Handle("DELETE /api/auth/account", auth(accountLimit(http.HandlerFunc(h.DeleteAccount))))

	mux.Handle("POST /api/reports", auth(reportLimit(http.HandlerFunc(h.CreateReport))))
	mux.Handle("GET /api/blocks", user(h.Blocks))
	mux.Handle("PUT /api/users/{username}/block", auth(voteLimit(http.HandlerFunc(h.BlockUser))))
	mux.Handle("DELETE /api/users/{username}/block", auth(voteLimit(http.HandlerFunc(h.UnblockUser))))

	mux.Handle("GET /api/threads", user(h.ListThreads))
	mux.Handle("POST /api/threads", auth(threadLimit(http.HandlerFunc(h.CreateThread))))
	mux.Handle("GET /api/threads/{id}", user(h.GetThread))
	mux.Handle("PUT /api/threads/{id}", auth(editLimit(http.HandlerFunc(h.UpdateThread))))
	mux.Handle("DELETE /api/threads/{id}", auth(editLimit(http.HandlerFunc(h.DeleteThread))))
	mux.Handle("POST /api/threads/{id}/comments", auth(commentLimit(http.HandlerFunc(h.CreateComment))))
	mux.Handle("PUT /api/comments/{id}", auth(editLimit(http.HandlerFunc(h.UpdateComment))))
	mux.Handle("DELETE /api/comments/{id}", auth(editLimit(http.HandlerFunc(h.DeleteComment))))
	for _, method := range []string{"PUT", "DELETE"} {
		mux.Handle(method+" /api/threads/{id}/vote", auth(voteLimit(http.HandlerFunc(h.VoteThread))))
		mux.Handle(method+" /api/comments/{id}/vote", auth(voteLimit(http.HandlerFunc(h.VoteComment))))
	}

	mux.Handle("GET /api/roadmap", user(h.Roadmap))
	mux.Handle("GET /api/mock-tests", user(h.MockTests))
	mux.Handle("POST /api/mock-tests", auth(mockLimit(http.HandlerFunc(h.StartMockTest))))
	mux.Handle("GET /api/mock-tests/{id}", user(h.MockTest))
	mux.Handle("POST /api/mock-tests/{id}/finish", user(h.FinishMockTest))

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
	mux.Handle("PUT /api/admin/threads/{id}", admin(h.AdminUpdateThread))
	mux.Handle("GET /api/admin/reports", admin(h.AdminReports))
	mux.Handle("DELETE /api/admin/reports/{id}", admin(h.AdminCloseReport))

	return middleware.Chain(mux,
		middleware.Recover,
		middleware.Logger,
		middleware.SecurityHeaders(cfg.CookieSecure),
		middleware.CORS(cfg.AllowedOrigin),
		byIP(600, time.Minute),
		middleware.CSRF(cfg.AllowedOrigin),
	)
}
