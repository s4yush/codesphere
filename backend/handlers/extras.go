package handlers

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"time"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

type tagCount struct {
	Tag   string `json:"tag"`
	Count int    `json:"count"`
}

func (h *Handler) Tags(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query(r.Context(),
		`SELECT t, count(*) FROM problems, unnest(tags) AS t WHERE published GROUP BY t ORDER BY t`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []tagCount{}
	for rows.Next() {
		var t tagCount
		if err := rows.Scan(&t.Tag, &t.Count); err != nil {
			serverError(w, err)
			return
		}
		out = append(out, t)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}

func (h *Handler) AddBookmark(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	_, err := h.DB.Exec(r.Context(),
		`INSERT INTO bookmarks (user_id, problem_id)
		 SELECT $1, p.id FROM problems p WHERE p.slug = $2 AND p.published
		 ON CONFLICT DO NOTHING`, id.ID, r.PathValue("slug"))
	if err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) RemoveBookmark(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	_, err := h.DB.Exec(r.Context(),
		`DELETE FROM bookmarks WHERE user_id = $1 AND problem_id = (SELECT id FROM problems WHERE slug = $2)`,
		id.ID, r.PathValue("slug"))
	if err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type dailyProblem struct {
	Slug       string `json:"slug"`
	Title      string `json:"title"`
	Category   string `json:"category"`
	Difficulty string `json:"difficulty"`
}

func (h *Handler) Daily(w http.ResponseWriter, r *http.Request) {
	var total int
	if err := h.DB.QueryRow(r.Context(), `SELECT count(*) FROM problems WHERE published`).Scan(&total); err != nil {
		serverError(w, err)
		return
	}
	if total == 0 {
		utils.JSON(w, http.StatusOK, nil)
		return
	}
	offset := int(time.Now().UTC().Unix()/86400) % total
	var d dailyProblem
	err := h.DB.QueryRow(r.Context(),
		`SELECT p.slug, p.title, c.name, p.difficulty FROM problems p JOIN categories c ON c.id = p.category_id
		 WHERE p.published ORDER BY p.id OFFSET $1 LIMIT 1`, offset).Scan(&d.Slug, &d.Title, &d.Category, &d.Difficulty)
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, d)
}

type submissionDetail struct {
	ID           int64     `json:"id"`
	ProblemSlug  string    `json:"problemSlug"`
	ProblemTitle string    `json:"problemTitle"`
	Language     string    `json:"language"`
	Verdict      string    `json:"verdict"`
	Passed       int       `json:"passed"`
	Total        int       `json:"total"`
	RuntimeMS    int       `json:"runtimeMs"`
	MemoryKB     int       `json:"memoryKb"`
	Error        string    `json:"error"`
	Code         string    `json:"code"`
	CreatedAt    time.Time `json:"createdAt"`
}

func (h *Handler) SubmissionDetail(w http.ResponseWriter, r *http.Request) {
	identity, _ := middleware.IdentityFrom(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	var d submissionDetail
	err = h.DB.QueryRow(r.Context(),
		`SELECT s.id, p.slug, p.title, s.language, s.verdict, s.passed, s.total, s.runtime_ms, s.memory_kb, s.error, s.code, s.created_at
		 FROM submissions s JOIN problems p ON p.id = s.problem_id
		 WHERE s.id = $1 AND s.user_id = $2`, id, identity.ID,
	).Scan(&d.ID, &d.ProblemSlug, &d.ProblemTitle, &d.Language, &d.Verdict, &d.Passed, &d.Total, &d.RuntimeMS, &d.MemoryKB, &d.Error, &d.Code, &d.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "submission not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, d)
}

type badge struct {
	Key         string `json:"key"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

func badgesFor(solved, hard, streak int) []badge {
	rules := []struct {
		ok bool
		b  badge
	}{
		{solved >= 1, badge{"first", "First solve", "Solved a first problem"}},
		{solved >= 10, badge{"ten", "10 solved", "Solved 10 problems"}},
		{solved >= 50, badge{"fifty", "50 solved", "Solved 50 problems"}},
		{solved >= 100, badge{"hundred", "100 solved", "Solved 100 problems"}},
		{hard >= 1, badge{"hard", "Hard solved", "Solved a hard problem"}},
		{streak >= 7, badge{"week", "7 day streak", "Practiced 7 days in a row"}},
		{streak >= 30, badge{"month", "30 day streak", "Practiced 30 days in a row"}},
	}
	out := []badge{}
	for _, rule := range rules {
		if rule.ok {
			out = append(out, rule.b)
		}
	}
	return out
}

func (h *Handler) userStreak(ctx context.Context, userID int64) (int, error) {
	rows, err := h.DB.Query(ctx,
		`SELECT DISTINCT (created_at AT TIME ZONE 'UTC')::date FROM submissions WHERE user_id = $1 ORDER BY 1 DESC LIMIT 400`, userID)
	if err != nil {
		return 0, err
	}
	defer rows.Close()
	var days []time.Time
	for rows.Next() {
		var day time.Time
		if err := rows.Scan(&day); err != nil {
			return 0, err
		}
		days = append(days, day)
	}
	if err := rows.Err(); err != nil {
		return 0, err
	}
	return computeStreak(days, time.Now().UTC().Truncate(24*time.Hour)), nil
}

type recentSolve struct {
	Slug       string    `json:"slug"`
	Title      string    `json:"title"`
	Difficulty string    `json:"difficulty"`
	At         time.Time `json:"at"`
}

type profileResponse struct {
	Username     string         `json:"username"`
	Avatar       string         `json:"avatar"`
	JoinedAt     time.Time      `json:"joinedAt"`
	Solved       int            `json:"solved"`
	ByDifficulty map[string]int `json:"byDifficulty"`
	Points       int            `json:"points"`
	Rank         *int           `json:"rank"`
	Streak       int            `json:"streak"`
	Badges       []badge        `json:"badges"`
	Recent       []recentSolve  `json:"recent"`
	Bio          string         `json:"bio"`
	Location     string         `json:"location"`
	Website      string         `json:"website"`
	Github       string         `json:"github"`
	Country      string         `json:"country"`
	FullName     string         `json:"fullName"`
	Work         string         `json:"work"`
	Linkedin     string         `json:"linkedin"`
	// Available is the number of published problems per difficulty.
	Available models.Distribution     `json:"available"`
	Calendar  models.ActivityCalendar `json:"calendar"`
	Languages []models.NameCount      `json:"languages"`
	Topics    []models.NameCount      `json:"topics"`
}

func (h *Handler) PublicProfile(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	var userID int64
	var public bool
	p := profileResponse{Recent: []recentSolve{}}
	err := h.DB.QueryRow(ctx,
		`SELECT id, username, avatar, created_at, profile_public, bio, location, website, github, country, full_name, work, linkedin FROM users
		 WHERE lower(username) = lower($1) AND NOT is_blocked`, r.PathValue("username"),
	).Scan(&userID, &p.Username, &p.Avatar, &p.JoinedAt, &public, &p.Bio, &p.Location, &p.Website, &p.Github,
		&p.Country, &p.FullName, &p.Work, &p.Linkedin)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !public) {
		utils.Error(w, http.StatusNotFound, "profile not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	solved, err := h.solvedByDifficulty(ctx, userID)
	if err != nil {
		serverError(w, err)
		return
	}
	p.Solved = solved.Total
	p.ByDifficulty = map[string]int{"easy": solved.Easy, "medium": solved.Medium, "hard": solved.Hard}
	if p.Available, err = h.publishedByDifficulty(ctx); err != nil {
		serverError(w, err)
		return
	}
	if p.Calendar, err = h.activity(ctx, userID, time.Now().UTC().Truncate(24*time.Hour)); err != nil {
		serverError(w, err)
		return
	}
	if p.Languages, err = h.solvedPer(ctx, userID, "language"); err != nil {
		serverError(w, err)
		return
	}
	if p.Topics, err = h.solvedPer(ctx, userID, "tag"); err != nil {
		serverError(w, err)
		return
	}
	p.Points = p.ByDifficulty["easy"]*10 + p.ByDifficulty["medium"]*20 + p.ByDifficulty["hard"]*30

	if p.Streak, err = h.userStreak(ctx, userID); err != nil {
		serverError(w, err)
		return
	}
	p.Badges = badgesFor(p.Solved, p.ByDifficulty["hard"], p.Streak)

	ranked, err := h.rankings(ctx, 0, "", 100000)
	if err != nil {
		serverError(w, err)
		return
	}
	for _, ru := range ranked {
		if ru.id == userID {
			rank := ru.row.Rank
			p.Rank = &rank
			break
		}
	}

	recent, err := h.DB.Query(ctx,
		`SELECT p.slug, p.title, p.difficulty, min(s.created_at) AS first_solved
		 FROM submissions s JOIN problems p ON p.id = s.problem_id AND p.published
		 WHERE s.user_id = $1 AND s.verdict = 'accepted' GROUP BY p.id ORDER BY first_solved DESC LIMIT 10`, userID)
	if err != nil {
		serverError(w, err)
		return
	}
	for recent.Next() {
		var rs recentSolve
		if err := recent.Scan(&rs.Slug, &rs.Title, &rs.Difficulty, &rs.At); err != nil {
			recent.Close()
			serverError(w, err)
			return
		}
		p.Recent = append(p.Recent, rs)
	}
	recent.Close()
	utils.JSON(w, http.StatusOK, p)
}
