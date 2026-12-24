package handlers

import (
	"context"
	"math"
	"net/http"
	"time"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"
)

const (
	dateKey    = "2006-01-02"
	seriesDays = 14
	trendDays  = 30
)

// leaderboardCTE needs a number of days as $1. Only problems first solved in that time count, 0 means all of them.
// $2 is a country code to rank only the people from there, or an empty text.
const leaderboardCTE = `
WITH solved AS (
	SELECT s.user_id, s.problem_id
	FROM submissions s JOIN problems p ON p.id = s.problem_id AND p.published
	WHERE s.verdict = 'accepted'
	GROUP BY s.user_id, s.problem_id
	HAVING $1 = 0 OR min(s.created_at) >= now() - make_interval(days => $1)
),
scores AS (
	SELECT u.id, u.username, u.avatar, u.country, count(*) AS solved,
	       sum(CASE p.difficulty WHEN 'easy' THEN 10 WHEN 'medium' THEN 20 ELSE 30 END) AS points
	FROM solved sv JOIN users u ON u.id = sv.user_id JOIN problems p ON p.id = sv.problem_id
	WHERE $2::text = '' OR u.country = $2
	GROUP BY u.id
),
ranked AS (
	SELECT id, username, avatar, country, solved, points, RANK() OVER (ORDER BY points DESC) AS rk FROM scores
)`

type rankedUser struct {
	id  int64
	row models.LeaderRow
}

func (h *Handler) rankings(ctx context.Context, days int, country string, limit int) ([]rankedUser, error) {
	rows, err := h.DB.Query(ctx, leaderboardCTE+`
		SELECT id, rk, username, avatar, country, solved, points FROM ranked ORDER BY rk, username LIMIT $3`, days, country, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []rankedUser
	for rows.Next() {
		var ru rankedUser
		if err := rows.Scan(&ru.id, &ru.row.Rank, &ru.row.Username, &ru.row.Avatar, &ru.row.Country, &ru.row.Solved, &ru.row.Points); err != nil {
			return nil, err
		}
		out = append(out, ru)
	}
	return out, rows.Err()
}

func (h *Handler) Leaderboard(w http.ResponseWriter, r *http.Request) {
	days := map[string]int{"week": 7, "month": 30}[r.URL.Query().Get("period")]
	country := r.URL.Query().Get("country")
	if country != "" && !countries[country] {
		utils.Error(w, http.StatusBadRequest, "unknown country")
		return
	}
	ranked, err := h.rankings(r.Context(), days, country, 100)
	if err != nil {
		serverError(w, err)
		return
	}
	out := make([]models.LeaderRow, 0, len(ranked))
	for _, ru := range ranked {
		out = append(out, ru.row)
	}
	utils.JSON(w, http.StatusOK, out)
}

func round1(f float64) float64 { return math.Round(f*10) / 10 }

func percentGrowth(recent, before int) *float64 {
	if before <= 0 {
		return nil
	}
	v := round1(float64(recent) / float64(before) * 100)
	return &v
}

func accuracyOf(accepted, total int) (float64, bool) {
	if total == 0 {
		return 0, false
	}
	return float64(accepted) / float64(total) * 100, true
}

func computeStreak(days []time.Time, today time.Time) int {
	set := make(map[string]bool, len(days))
	for _, d := range days {
		set[d.UTC().Format(dateKey)] = true
	}
	cursor := today
	if !set[cursor.Format(dateKey)] {
		cursor = cursor.AddDate(0, 0, -1)
	}
	n := 0
	for set[cursor.Format(dateKey)] {
		n++
		cursor = cursor.AddDate(0, 0, -1)
	}
	return n
}

func buildProgress(rng string, solves map[string]int, today, joined time.Time) []models.ProgressPoint {
	days, step := 30, 3
	switch rng {
	case "7D":
		days, step = 7, 1
	case "3M":
		days, step = 90, 7
	case "1Y":
		days, step = 365, 30
	case "All":
		span := int(today.Sub(joined.UTC().Truncate(24*time.Hour)).Hours()/24) + 1
		if span < 14 {
			span = 14
		}
		if span > 3650 {
			span = 3650
		}
		days, step = span, (span+11)/12
	}
	start := today.AddDate(0, 0, -(days - 1))
	out := make([]models.ProgressPoint, 0, days/step+1)
	for offset := 0; offset < days; offset += step {
		end := offset + step
		if end > days {
			end = days
		}
		sum := 0
		for d := offset; d < end; d++ {
			sum += solves[start.AddDate(0, 0, d).Format(dateKey)]
		}
		out = append(out, models.ProgressPoint{Label: start.AddDate(0, 0, end-1).Format("Jan 2"), Solved: sum})
	}
	return out
}

func (h *Handler) countAccepted(ctx context.Context, userID int64, where string) (int, int, error) {
	var accepted, total int
	err := h.DB.QueryRow(ctx,
		`SELECT count(*) FILTER (WHERE verdict = 'accepted'), count(*) FROM submissions WHERE user_id = $1 `+where,
		userID).Scan(&accepted, &total)
	return accepted, total, err
}

func (h *Handler) Dashboard(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	id, _ := middleware.IdentityFrom(ctx)
	rng := r.URL.Query().Get("range")
	today := time.Now().UTC().Truncate(24 * time.Hour)
	var d models.Dashboard

	if err := h.DB.QueryRow(ctx, `SELECT username, created_at FROM users WHERE id = $1`, id.ID).Scan(&d.User.Username, &d.User.JoinedAt); err != nil {
		serverError(w, err)
		return
	}

	var newProblems int
	if err := h.DB.QueryRow(ctx,
		`SELECT count(*), count(*) FILTER (WHERE created_at >= now() - make_interval(days => $1)) FROM problems WHERE published`,
		trendDays).Scan(&d.Stats.TotalProblems, &newProblems); err != nil {
		serverError(w, err)
		return
	}
	d.Stats.TotalDelta = percentGrowth(newProblems, d.Stats.TotalProblems-newProblems)

	solves := map[string]int{}
	solvedRows, err := h.DB.Query(ctx,
		`SELECT to_char(first_day, 'YYYY-MM-DD'), count(*) FROM (
			SELECT (min(s.created_at) AT TIME ZONE 'UTC')::date AS first_day
			FROM submissions s JOIN problems p ON p.id = s.problem_id AND p.published
			WHERE s.user_id = $1 AND s.verdict = 'accepted' GROUP BY s.problem_id
		 ) t GROUP BY first_day`, id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	for solvedRows.Next() {
		var day string
		var n int
		if err := solvedRows.Scan(&day, &n); err != nil {
			solvedRows.Close()
			serverError(w, err)
			return
		}
		solves[day] = n
		d.Stats.Solved += n
	}
	solvedRows.Close()

	recentSolved := 0
	for i := 0; i < trendDays; i++ {
		recentSolved += solves[today.AddDate(0, 0, -i).Format(dateKey)]
	}
	d.Stats.SolvedDelta = percentGrowth(recentSolved, d.Stats.Solved-recentSolved)

	allOK, allTotal, err := h.countAccepted(ctx, id.ID, "")
	if err != nil {
		serverError(w, err)
		return
	}
	if acc, ok := accuracyOf(allOK, allTotal); ok {
		d.Stats.Accuracy = round1(acc)
	}
	recentOK, recentTotal, err := h.countAccepted(ctx, id.ID, "AND created_at >= now() - interval '30 days'")
	if err != nil {
		serverError(w, err)
		return
	}
	priorOK, priorTotal := allOK-recentOK, allTotal-recentTotal
	recentAcc, okRecent := accuracyOf(recentOK, recentTotal)
	priorAcc, okPrior := accuracyOf(priorOK, priorTotal)
	if okRecent && okPrior {
		v := round1(recentAcc - priorAcc)
		d.Stats.AccuracyDelta = &v
	}

	dayRows, err := h.DB.Query(ctx,
		`SELECT DISTINCT (created_at AT TIME ZONE 'UTC')::date FROM submissions
		 WHERE user_id = $1 ORDER BY 1 DESC LIMIT 400`, id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	var activeDays []time.Time
	for dayRows.Next() {
		var day time.Time
		if err := dayRows.Scan(&day); err != nil {
			dayRows.Close()
			serverError(w, err)
			return
		}
		activeDays = append(activeDays, day)
	}
	dayRows.Close()
	d.Streak = computeStreak(activeDays, today)

	d.Progress = buildProgress(rng, solves, today, d.User.JoinedAt)

	if d.Distribution, err = h.publishedByDifficulty(ctx); err != nil {
		serverError(w, err)
		return
	}
	if d.SolvedBy, err = h.solvedByDifficulty(ctx, id.ID); err != nil {
		serverError(w, err)
		return
	}
	if d.Calendar, err = h.activity(ctx, id.ID, today); err != nil {
		serverError(w, err)
		return
	}

	skillRows, err := h.DB.Query(ctx,
		`SELECT c.name, count(p.id), count(a.problem_id)
		 FROM categories c
		 LEFT JOIN problems p ON p.category_id = c.id AND p.published
		 LEFT JOIN (SELECT DISTINCT problem_id FROM submissions WHERE user_id = $1 AND verdict = 'accepted') a ON a.problem_id = p.id
		 GROUP BY c.id, c.name, c.position ORDER BY c.position, c.id`, id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	d.Skills = []models.Skill{}
	for skillRows.Next() {
		var s models.Skill
		if err := skillRows.Scan(&s.Name, &s.Total, &s.Solved); err != nil {
			skillRows.Close()
			serverError(w, err)
			return
		}
		if s.Total > 0 {
			s.Percent = int(math.Round(float64(s.Solved) / float64(s.Total) * 100))
		}
		d.Skills = append(d.Skills, s)
	}
	skillRows.Close()

	actRows, err := h.DB.Query(ctx,
		`SELECT s.id, p.slug, p.title, p.difficulty, s.verdict, s.created_at
		 FROM submissions s JOIN problems p ON p.id = s.problem_id
		 WHERE s.user_id = $1 ORDER BY s.created_at DESC LIMIT 5`, id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	d.Activity = []models.Activity{}
	for actRows.Next() {
		var a models.Activity
		if err := actRows.Scan(&a.ID, &a.Slug, &a.Title, &a.Difficulty, &a.Verdict, &a.At); err != nil {
			actRows.Close()
			serverError(w, err)
			return
		}
		d.Activity = append(d.Activity, a)
	}
	actRows.Close()

	ranked, err := h.rankings(ctx, 0, "", 100000)
	if err != nil {
		serverError(w, err)
		return
	}
	d.Ranked = len(ranked)
	d.Leaders = []models.LeaderRow{}
	for i, ru := range ranked {
		if i < 3 {
			d.Leaders = append(d.Leaders, ru.row)
		}
		if ru.id == id.ID {
			row := ru.row
			d.Me = &row
			rank := row.Rank
			d.Stats.Rank = &rank
		}
	}

	d.Series, err = h.series(ctx, id.ID, today, solves, d.Stats.TotalProblems)
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, d)
}

func (h *Handler) series(ctx context.Context, userID int64, today time.Time, solves map[string]int, totalProblems int) (models.Series, error) {
	s := models.Series{Problems: make([]int, seriesDays), Solved: make([]int, seriesDays), Accuracy: []float64{}}
	start := today.AddDate(0, 0, -(seriesDays - 1))

	created := map[string]int{}
	rows, err := h.DB.Query(ctx,
		`SELECT to_char((created_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD'), count(*)
		 FROM problems WHERE published GROUP BY 1`)
	if err != nil {
		return s, err
	}
	for rows.Next() {
		var day string
		var n int
		if err := rows.Scan(&day, &n); err != nil {
			rows.Close()
			return s, err
		}
		created[day] = n
	}
	rows.Close()

	after := 0
	for i := 0; i < seriesDays; i++ {
		after += created[start.AddDate(0, 0, i).Format(dateKey)]
	}
	running := totalProblems - after
	for i := 0; i < seriesDays; i++ {
		day := start.AddDate(0, 0, i).Format(dateKey)
		running += created[day]
		s.Problems[i] = running
		s.Solved[i] = solves[day]
	}

	type tally struct{ ok, total int }
	perDay := map[string]tally{}
	subRows, err := h.DB.Query(ctx,
		`SELECT to_char((created_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD'),
		        count(*) FILTER (WHERE verdict = 'accepted'), count(*)
		 FROM submissions WHERE user_id = $1 AND created_at >= $2 GROUP BY 1`, userID, start)
	if err != nil {
		return s, err
	}
	for subRows.Next() {
		var day string
		var t tally
		if err := subRows.Scan(&day, &t.ok, &t.total); err != nil {
			subRows.Close()
			return s, err
		}
		perDay[day] = t
	}
	subRows.Close()

	last := 0.0
	seen := false
	values := make([]float64, seriesDays)
	for i := 0; i < seriesDays; i++ {
		if t, ok := perDay[start.AddDate(0, 0, i).Format(dateKey)]; ok && t.total > 0 {
			last = float64(t.ok) / float64(t.total) * 100
			seen = true
		}
		values[i] = round1(last)
	}
	if seen {
		s.Accuracy = values
	}
	return s, nil
}
