package handlers

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"
	"time"

	"codesphere/executor"
	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

const maxSourceBytes = 64 * 1024

type runRequest struct {
	Language string  `json:"language"`
	Code     string  `json:"code"`
	Stdin    *string `json:"stdin"`
}

type problemRef struct {
	ID          int64
	TimeLimitMS int
}

func (h *Handler) problemRef(ctx context.Context, slug string) (problemRef, error) {
	var p problemRef
	err := h.DB.QueryRow(ctx,
		`SELECT id, time_limit_ms FROM problems WHERE slug = $1 AND published`, slug,
	).Scan(&p.ID, &p.TimeLimitMS)
	return p, err
}

func (h *Handler) loadCases(ctx context.Context, problemID int64, samplesOnly bool) ([]executor.Case, error) {
	rows, err := h.DB.Query(ctx,
		`SELECT input, expected_output, is_sample FROM test_cases
		 WHERE problem_id = $1 AND (NOT $2 OR is_sample) ORDER BY position, id`, problemID, samplesOnly)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var cases []executor.Case
	for rows.Next() {
		var c executor.Case
		var sample bool
		if err := rows.Scan(&c.Input, &c.Expected, &sample); err != nil {
			return nil, err
		}
		c.Hidden = !sample
		cases = append(cases, c)
	}
	return cases, rows.Err()
}

func validateRun(w http.ResponseWriter, in *runRequest) bool {
	in.Code = utils.Clean(in.Code)
	if in.Stdin != nil {
		cleaned := utils.Clean(*in.Stdin)
		in.Stdin = &cleaned
	}
	if _, ok := executor.Lookup(in.Language); !ok {
		utils.Error(w, http.StatusBadRequest, "unsupported language")
		return false
	}
	if len(in.Code) == 0 || len(in.Code) > maxSourceBytes {
		utils.Error(w, http.StatusBadRequest, "code must be between 1 byte and 64 KB")
		return false
	}
	if in.Stdin != nil && len(*in.Stdin) > maxSourceBytes {
		utils.Error(w, http.StatusBadRequest, "input is too large")
		return false
	}
	return true
}

func runnerError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, executor.ErrUnsupported):
		utils.Error(w, http.StatusBadRequest, "unsupported language")
	case errors.Is(err, context.Canceled), errors.Is(err, context.DeadlineExceeded):
		utils.Error(w, http.StatusServiceUnavailable, "the runner is busy, try again")
	case errors.Is(err, executor.ErrUnavailable):
		log.Printf("runner: %v", err)
		utils.Error(w, http.StatusServiceUnavailable, "code runner is unavailable")
	default:
		serverError(w, err)
	}
}

func (h *Handler) RunCode(w http.ResponseWriter, r *http.Request) {
	var in runRequest
	if !utils.Decode(w, r, &in) || !validateRun(w, &in) {
		return
	}
	if !h.allowed(w, r) {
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
	ctx, cancel := context.WithTimeout(r.Context(), 90*time.Second)
	defer cancel()

	if in.Stdin != nil {
		res, err := h.Runner.Run(ctx, in.Language, in.Code, *in.Stdin, p.TimeLimitMS)
		if err != nil {
			runnerError(w, err)
			return
		}
		utils.JSON(w, http.StatusOK, map[string]any{"mode": "custom", "custom": res})
		return
	}

	cases, err := h.loadCases(ctx, p.ID, true)
	if err != nil {
		serverError(w, err)
		return
	}
	if len(cases) == 0 {
		utils.Error(w, http.StatusUnprocessableEntity, "this problem has no sample cases")
		return
	}
	report, err := h.Runner.Judge(ctx, in.Language, in.Code, cases, executor.Options{TimeLimitMS: p.TimeLimitMS})
	if err != nil {
		runnerError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, map[string]any{"mode": "samples", "report": report})
}

func (h *Handler) Submit(w http.ResponseWriter, r *http.Request) {
	// Judging takes a while. An answer sent just before a mock test ends must still count.
	received := time.Now()
	id, _ := middleware.IdentityFrom(r.Context())
	var in runRequest
	if !utils.Decode(w, r, &in) || !validateRun(w, &in) {
		return
	}
	if !h.allowed(w, r) {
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
	ctx, cancel := context.WithTimeout(r.Context(), 120*time.Second)
	defer cancel()

	cases, err := h.loadCases(ctx, p.ID, false)
	if err != nil {
		serverError(w, err)
		return
	}
	if len(cases) == 0 {
		utils.Error(w, http.StatusUnprocessableEntity, "this problem has no test cases")
		return
	}
	report, err := h.Runner.Judge(ctx, in.Language, in.Code, cases, executor.Options{TimeLimitMS: p.TimeLimitMS, StopOnFail: true})
	if err != nil {
		runnerError(w, err)
		return
	}

	var submissionID int64
	err = h.DB.QueryRow(r.Context(),
		`INSERT INTO submissions (user_id, problem_id, language, code, verdict, passed, total, runtime_ms, memory_kb, error, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
		id.ID, p.ID, in.Language, in.Code, report.Verdict, report.Passed, report.Total, report.RuntimeMS, report.MemoryKB, report.Error, received,
	).Scan(&submissionID)
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, map[string]any{"mode": "submit", "submissionId": submissionID, "report": report})
}

func (h *Handler) MySubmissions(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	limit, err := strconv.Atoi(r.URL.Query().Get("limit"))
	if err != nil || limit < 1 || limit > 200 {
		limit = 50
	}
	rows, err := h.DB.Query(r.Context(),
		`SELECT s.id, p.slug, p.title, p.difficulty, s.language, s.verdict, s.passed, s.total, s.runtime_ms, s.memory_kb, s.created_at
		 FROM submissions s JOIN problems p ON p.id = s.problem_id
		 WHERE s.user_id = $1 AND ($2::text = '' OR p.slug = $2)
		 ORDER BY s.created_at DESC LIMIT $3`, id.ID, r.URL.Query().Get("problem"), limit)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []models.Submission{}
	for rows.Next() {
		var s models.Submission
		if err := rows.Scan(&s.ID, &s.ProblemSlug, &s.ProblemTitle, &s.Difficulty, &s.Language, &s.Verdict, &s.Passed, &s.Total, &s.RuntimeMS, &s.MemoryKB, &s.CreatedAt); err != nil {
			serverError(w, err)
			return
		}
		out = append(out, s)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}
