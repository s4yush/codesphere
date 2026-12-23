package handlers

import (
	"errors"
	"net/http"
	"strings"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

func (h *Handler) Categories(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query(r.Context(),
		`SELECT c.id, c.slug, c.name, count(p.id) FILTER (WHERE p.published)
		 FROM categories c LEFT JOIN problems p ON p.category_id = c.id
		 GROUP BY c.id ORDER BY c.position, c.id`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []models.Category{}
	for rows.Next() {
		var c models.Category
		if err := rows.Scan(&c.ID, &c.Slug, &c.Name, &c.Count); err != nil {
			serverError(w, err)
			return
		}
		out = append(out, c)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}

// problemProgress needs the user's id as $1 and a problem called p.
const problemProgress = `
	EXISTS (SELECT 1 FROM submissions s WHERE s.problem_id = p.id AND s.user_id = $1 AND s.verdict = 'accepted') AS solved,
	EXISTS (SELECT 1 FROM submissions s WHERE s.problem_id = p.id AND s.user_id = $1) AS attempted,
	EXISTS (SELECT 1 FROM bookmarks b WHERE b.problem_id = p.id AND b.user_id = $1),
	(SELECT round(100.0 * count(*) FILTER (WHERE s.verdict = 'accepted') / NULLIF(count(*), 0))::int FROM submissions s WHERE s.problem_id = p.id)`

func (h *Handler) ListProblems(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	q := r.URL.Query()
	rows, err := h.DB.Query(r.Context(),
		`SELECT p.id, p.slug, p.title, c.slug, c.name, p.difficulty, p.tags, `+problemProgress+`
		 FROM problems p JOIN categories c ON c.id = p.category_id
		 WHERE p.published
		   AND ($2::text = '' OR c.slug = $2)
		   AND ($3::text = '' OR p.difficulty = $3)
		   AND ($4::text = '' OR strpos(lower(p.title), lower($4)) > 0
		        OR EXISTS (SELECT 1 FROM unnest(p.tags) AS t WHERE strpos(t, lower($4)) > 0 OR strpos(replace(t, '-', ' '), lower($4)) > 0))
		   AND ($5::text = '' OR $5 = ANY (p.tags))
		   AND (NOT $6::boolean OR EXISTS (SELECT 1 FROM bookmarks b2 WHERE b2.problem_id = p.id AND b2.user_id = $1))
		 ORDER BY c.position, p.id LIMIT 500`,
		id.ID, q.Get("category"), q.Get("difficulty"), strings.TrimSpace(q.Get("q")), q.Get("tag"), q.Get("bookmarked") == "1")
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []models.ProblemSummary{}
	for rows.Next() {
		var p models.ProblemSummary
		if err := rows.Scan(&p.ID, &p.Slug, &p.Title, &p.CategorySlug, &p.Category, &p.Difficulty, &p.Tags,
			&p.Solved, &p.Attempted, &p.Bookmarked, &p.Acceptance); err != nil {
			serverError(w, err)
			return
		}
		out = append(out, p)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}

func (h *Handler) GetProblem(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var p models.ProblemDetail
	// The neighbours are the ones before and after it in the problem list.
	err := h.DB.QueryRow(r.Context(),
		`SELECT p.id, p.slug, p.title, c.slug, c.name, p.difficulty, p.statement,
		        p.input_format, p.output_format, p.constraints_text, p.time_limit_ms, p.published,
		        p.tags, p.hints, p.editorial, (SELECT count(*) FROM threads t WHERE t.problem_id = p.id),
		        COALESCE(near.prev, ''), COALESCE(near.next, ''), `+problemProgress+`
		 FROM problems p JOIN categories c ON c.id = p.category_id
		 JOIN (SELECT p2.id, lag(p2.slug) OVER list AS prev, lead(p2.slug) OVER list AS next
		       FROM problems p2 JOIN categories c2 ON c2.id = p2.category_id WHERE p2.published
		       WINDOW list AS (ORDER BY c2.position, p2.id)) near ON near.id = p.id
		 WHERE p.slug = $2 AND p.published`, id.ID, r.PathValue("slug"),
	).Scan(&p.ID, &p.Slug, &p.Title, &p.CategorySlug, &p.Category, &p.Difficulty, &p.Statement,
		&p.InputFormat, &p.OutputFormat, &p.Constraints, &p.TimeLimitMS, &p.Published,
		&p.Tags, &p.Hints, &p.Editorial, &p.Discussions, &p.Prev, &p.Next,
		&p.Solved, &p.Attempted, &p.Bookmarked, &p.Acceptance)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "problem not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if p.Editorial != "" && !p.Solved && id.Role != "admin" {
		p.Editorial = ""
		p.EditorialLocked = true
	}
	p.Samples = []models.TestCase{}
	rows, err := h.DB.Query(r.Context(),
		`SELECT id, input, expected_output, is_sample FROM test_cases
		 WHERE problem_id = $1 AND is_sample ORDER BY position, id`, p.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	for rows.Next() {
		var t models.TestCase
		if err := rows.Scan(&t.ID, &t.Input, &t.ExpectedOutput, &t.IsSample); err != nil {
			serverError(w, err)
			return
		}
		p.Samples = append(p.Samples, t)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, p)
}
