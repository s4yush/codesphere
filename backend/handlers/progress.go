package handlers

import (
	"context"
	"errors"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

// calendarDays covers the 53 weeks an activity calendar shows.
const calendarDays = 371

const maxNote = 10000

// activity counts a user's submissions per day and finds their longest streak.
func (h *Handler) activity(ctx context.Context, userID int64, today time.Time) (models.ActivityCalendar, error) {
	c := models.ActivityCalendar{Days: map[string]int{}}
	rows, err := h.DB.Query(ctx,
		`SELECT (created_at AT TIME ZONE 'UTC')::date AS day, count(*) FROM submissions
		 WHERE user_id = $1 GROUP BY day ORDER BY day`, userID)
	if err != nil {
		return c, err
	}
	defer rows.Close()
	first := today.AddDate(0, 0, -(calendarDays - 1))
	var days []time.Time
	for rows.Next() {
		var day time.Time
		var n int
		if err := rows.Scan(&day, &n); err != nil {
			return c, err
		}
		days = append(days, day)
		if !day.Before(first) {
			c.Days[day.Format(dateKey)] = n
			c.Active++
			c.Total += n
		}
	}
	c.Longest = longestStreak(days)
	return c, rows.Err()
}

// longestStreak expects the days in order, each one once.
func longestStreak(days []time.Time) int {
	best, run := 0, 0
	for i, day := range days {
		if i > 0 && day.Equal(days[i-1].AddDate(0, 0, 1)) {
			run++
		} else {
			run = 1
		}
		best = max(best, run)
	}
	return best
}

func (h *Handler) solvedByDifficulty(ctx context.Context, userID int64) (models.Distribution, error) {
	var d models.Distribution
	err := h.DB.QueryRow(ctx,
		`SELECT count(*) FILTER (WHERE difficulty = 'easy'), count(*) FILTER (WHERE difficulty = 'medium'),
		        count(*) FILTER (WHERE difficulty = 'hard'), count(*)
		 FROM problems p WHERE published AND EXISTS (
			SELECT 1 FROM submissions s WHERE s.problem_id = p.id AND s.user_id = $1 AND s.verdict = 'accepted')`,
		userID).Scan(&d.Easy, &d.Medium, &d.Hard, &d.Total)
	return d, err
}

func (h *Handler) publishedByDifficulty(ctx context.Context) (models.Distribution, error) {
	var d models.Distribution
	err := h.DB.QueryRow(ctx,
		`SELECT count(*) FILTER (WHERE difficulty = 'easy'), count(*) FILTER (WHERE difficulty = 'medium'),
		        count(*) FILTER (WHERE difficulty = 'hard'), count(*)
		 FROM problems WHERE published`).Scan(&d.Easy, &d.Medium, &d.Hard, &d.Total)
	return d, err
}

// solvedPer counts a user's solved problems per language or per tag.
func (h *Handler) solvedPer(ctx context.Context, userID int64, what string) ([]models.NameCount, error) {
	query := `SELECT s.language, count(DISTINCT s.problem_id) AS n
		FROM submissions s JOIN problems p ON p.id = s.problem_id AND p.published
		WHERE s.user_id = $1 AND s.verdict = 'accepted' GROUP BY 1 ORDER BY n DESC, 1`
	if what == "tag" {
		query = `SELECT t, count(DISTINCT p.id) AS n
			FROM submissions s JOIN problems p ON p.id = s.problem_id AND p.published, unnest(p.tags) AS t
			WHERE s.user_id = $1 AND s.verdict = 'accepted' GROUP BY 1 ORDER BY n DESC, 1 LIMIT 16`
	}
	rows, err := h.DB.Query(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.NameCount{}
	for rows.Next() {
		var nc models.NameCount
		if err := rows.Scan(&nc.Name, &nc.Count); err != nil {
			return nil, err
		}
		out = append(out, nc)
	}
	return out, rows.Err()
}

// Streak also tells whether today is already part of it.
func (h *Handler) Streak(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	days, err := h.userStreak(r.Context(), id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	var today bool
	if err := h.DB.QueryRow(r.Context(),
		`SELECT EXISTS (SELECT 1 FROM submissions WHERE user_id = $1
		 AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`, id.ID).Scan(&today); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, map[string]any{"days": days, "today": today})
}

func (h *Handler) GetNote(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var note models.Note
	err := h.DB.QueryRow(r.Context(),
		`SELECT n.body, n.updated_at FROM notes n JOIN problems p ON p.id = n.problem_id
		 WHERE n.user_id = $1 AND p.slug = $2`, id.ID, r.PathValue("slug")).Scan(&note.Body, &note.UpdatedAt)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, note)
}

// SaveNote keeps one private note per problem. An empty one is removed.
func (h *Handler) SaveNote(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in struct {
		Body string `json:"body"`
	}
	if !utils.Decode(w, r, &in) {
		return
	}
	body := utils.Clean(in.Body)
	if utf8.RuneCountInString(body) > maxNote {
		utils.Error(w, http.StatusBadRequest, "a note can have at most 10,000 characters")
		return
	}
	p, err := h.problemRef(r.Context(), r.PathValue("slug"))
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "problem not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if strings.TrimSpace(body) == "" {
		if _, err := h.DB.Exec(r.Context(), `DELETE FROM notes WHERE user_id = $1 AND problem_id = $2`, id.ID, p.ID); err != nil {
			serverError(w, err)
			return
		}
		utils.JSON(w, http.StatusOK, models.Note{})
		return
	}
	note := models.Note{Body: body}
	err = h.DB.QueryRow(r.Context(),
		`INSERT INTO notes (user_id, problem_id, body) VALUES ($1, $2, $3)
		 ON CONFLICT (user_id, problem_id) DO UPDATE SET body = EXCLUDED.body, updated_at = now()
		 RETURNING updated_at`, id.ID, p.ID, body).Scan(&note.UpdatedAt)
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, note)
}

// SubmissionSpeed compares an accepted answer with the best accepted answers of every other
// person who solved the problem in the same language, and with the person's own earlier ones.
func (h *Handler) SubmissionSpeed(w http.ResponseWriter, r *http.Request) {
	identity, _ := middleware.IdentityFrom(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	var problemID int64
	var speed models.Speed
	err = h.DB.QueryRow(r.Context(),
		`SELECT problem_id, language, runtime_ms, memory_kb FROM submissions WHERE id = $1 AND user_id = $2 AND verdict = 'accepted'`,
		id, identity.ID).Scan(&problemID, &speed.Language, &speed.Runtime.Value, &speed.Memory.Value)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "submission not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	var times, memory []int
	if speed.Memory.Value > 0 {
		rows, err := h.DB.Query(r.Context(),
			`SELECT user_id, min(runtime_ms), min(memory_kb) FROM submissions
			 WHERE problem_id = $1 AND language = $2 AND verdict = 'accepted' AND memory_kb > 0
			   AND (user_id <> $3 OR id < $4) GROUP BY user_id`,
			problemID, speed.Language, identity.ID, id)
		if err != nil {
			serverError(w, err)
			return
		}
		defer rows.Close()
		for rows.Next() {
			var person int64
			var ms, kb int
			if err := rows.Scan(&person, &ms, &kb); err != nil {
				serverError(w, err)
				return
			}
			if person == identity.ID {
				speed.Runtime.Previous, speed.Memory.Previous = &ms, &kb
				continue
			}
			times, memory = append(times, ms), append(memory, kb)
		}
		if err := rows.Err(); err != nil {
			serverError(w, err)
			return
		}
	}
	speed.People = len(times)
	compare(&speed.Runtime, times)
	compare(&speed.Memory, memory)
	utils.JSON(w, http.StatusOK, speed)
}

// compare fills in the share of people who needed more and up to 12 bars for a chart.
func compare(m *models.Measure, others []int) {
	m.Bars = []models.SpeedBar{}
	if len(others) == 0 {
		return
	}
	low, high, beaten := m.Value, m.Value, 0
	for _, n := range others {
		low, high = min(low, n), max(high, n)
		if n > m.Value {
			beaten++
		}
	}
	percent := int(math.Round(float64(beaten) / float64(len(others)) * 100))
	m.Beats, m.Best = &percent, low == m.Value && (m.Previous == nil || *m.Previous >= m.Value)

	width := max(1, (high-low)/12+1)
	for from := low; from <= high; from += width {
		m.Bars = append(m.Bars, models.SpeedBar{From: from, To: from + width - 1})
	}
	for _, n := range others {
		m.Bars[(n-low)/width].People++
	}
	m.Bars[(m.Value-low)/width].Mine = true
}

// People often paste the whole address of their LinkedIn page. Only the name in it is kept.
var (
	linkedinPage = regexp.MustCompile(`^(?i:(?:https?://)?(?:[a-z]{2,3}\.)?linkedin\.com/in/)([^/?#]+)[/?#]?.*$`)
	linkedinName = regexp.MustCompile(`^[\p{L}\p{N}_-]{3,100}$`)
)

var githubName = regexp.MustCompile(`^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$`)

// profileText cleans what a user wrote about themselves and returns why it cannot be saved.
func profileText(in *profileRequest) string {
	for _, field := range []*string{in.Bio, in.Location, in.Website, in.Github, in.Linkedin} {
		if field != nil {
			*field = strings.TrimSpace(utils.Clean(*field))
		}
	}
	for _, field := range []*string{in.FullName, in.Work} {
		if field != nil {
			*field = strings.Join(strings.Fields(utils.Clean(*field)), " ")
		}
	}
	for _, field := range []*string{in.Bio, in.Location, in.FullName, in.Work} {
		if field != nil && utils.Offensive(*field) {
			return offensiveText
		}
	}
	if in.FullName != nil && utf8.RuneCountInString(*in.FullName) > 60 {
		return "the name can have at most 60 characters"
	}
	if in.Work != nil && utf8.RuneCountInString(*in.Work) > 80 {
		return "the company or school can have at most 80 characters"
	}
	if in.Country != nil && *in.Country != "" && !countries[*in.Country] {
		return "choose a country from the list"
	}
	if in.Linkedin != nil && *in.Linkedin != "" {
		name := *in.Linkedin
		if page := linkedinPage.FindStringSubmatch(name); page != nil {
			name = page[1]
		}
		if plain, err := url.PathUnescape(name); err == nil {
			name = plain
		}
		if !linkedinName.MatchString(name) {
			return "enter the address of your LinkedIn page, such as linkedin.com/in/your-name"
		}
		*in.Linkedin = name
	}
	if in.Bio != nil && utf8.RuneCountInString(*in.Bio) > 200 {
		return "the bio can have at most 200 characters"
	}
	if in.Location != nil && utf8.RuneCountInString(*in.Location) > 60 {
		return "the location can have at most 60 characters"
	}
	if in.Github != nil && *in.Github != "" && !githubName.MatchString(*in.Github) {
		return "enter only your GitHub username, without the address"
	}
	if in.Website != nil && *in.Website != "" {
		at, err := url.Parse(*in.Website)
		if err != nil || (at.Scheme != "https" && at.Scheme != "http") || at.Host == "" || at.User != nil || utf8.RuneCountInString(*in.Website) > 200 {
			return "the website must be a full address that starts with https://"
		}
	}
	return ""
}
