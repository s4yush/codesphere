package handlers

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"codesphere/executor"
	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

var difficulties = map[string]bool{"easy": true, "medium": true, "hard": true}

type categoryRequest struct {
	Name string `json:"name"`
}

func (h *Handler) AdminCreateCategory(w http.ResponseWriter, r *http.Request) {
	var in categoryRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	name := strings.TrimSpace(utils.Clean(in.Name))
	if len(name) < 2 || len(name) > 60 {
		utils.Error(w, http.StatusBadRequest, "area name must be 2 to 60 characters")
		return
	}
	var c models.Category
	err := h.DB.QueryRow(r.Context(),
		`INSERT INTO categories (slug, name, position)
		 VALUES ($1, $2, COALESCE((SELECT max(position) FROM categories), 0) + 1)
		 RETURNING id, slug, name`, utils.Slugify(name), name).Scan(&c.ID, &c.Slug, &c.Name)
	if pgCode(err) == "23505" {
		utils.Error(w, http.StatusConflict, "this area already exists")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusCreated, c)
}

func (h *Handler) AdminDeleteCategory(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	tag, err := h.DB.Exec(r.Context(), `DELETE FROM categories WHERE id = $1`, id)
	if pgCode(err) == "23503" {
		utils.Error(w, http.StatusConflict, "move or delete the questions in this area first")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		utils.Error(w, http.StatusNotFound, "area not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) AdminListProblems(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query(r.Context(),
		`SELECT p.id, p.slug, p.title, c.slug, c.name, p.difficulty, p.published,
		        (SELECT count(*) FROM test_cases t WHERE t.problem_id = p.id), p.created_at
		 FROM problems p JOIN categories c ON c.id = p.category_id ORDER BY p.id DESC`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []models.AdminProblemRow{}
	for rows.Next() {
		var p models.AdminProblemRow
		if err := rows.Scan(&p.ID, &p.Slug, &p.Title, &p.CategorySlug, &p.Category, &p.Difficulty, &p.Published, &p.TestCount, &p.CreatedAt); err != nil {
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

func (h *Handler) AdminGetProblem(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	var p models.ProblemDetail
	err = h.DB.QueryRow(r.Context(),
		`SELECT p.id, p.slug, p.title, c.slug, c.name, p.difficulty, p.statement,
		        p.input_format, p.output_format, p.constraints_text, p.time_limit_ms, p.published,
		        p.tags, p.hints, p.editorial
		 FROM problems p JOIN categories c ON c.id = p.category_id WHERE p.id = $1`, id,
	).Scan(&p.ID, &p.Slug, &p.Title, &p.CategorySlug, &p.Category, &p.Difficulty, &p.Statement,
		&p.InputFormat, &p.OutputFormat, &p.Constraints, &p.TimeLimitMS, &p.Published,
		&p.Tags, &p.Hints, &p.Editorial)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "problem not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	p.Tests = []models.TestCase{}
	rows, err := h.DB.Query(r.Context(),
		`SELECT id, input, expected_output, is_sample FROM test_cases WHERE problem_id = $1 ORDER BY position, id`, id)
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
		p.Tests = append(p.Tests, t)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, p)
}

func validateProblem(in *models.ProblemInput) string {
	in.Tags = cleanTags(in.Tags)
	in.Hints = cleanHints(in.Hints)
	in.Editorial = utils.Clean(in.Editorial)
	if len(in.Editorial) > 20000 {
		return "editorial is too long"
	}
	in.Title = strings.TrimSpace(utils.Clean(in.Title))
	in.Statement = strings.TrimSpace(utils.Clean(in.Statement))
	in.InputFormat = utils.Clean(in.InputFormat)
	in.OutputFormat = utils.Clean(in.OutputFormat)
	in.Constraints = utils.Clean(in.Constraints)
	for i := range in.Tests {
		in.Tests[i].Input = utils.Clean(in.Tests[i].Input)
		in.Tests[i].ExpectedOutput = utils.Clean(in.Tests[i].ExpectedOutput)
	}
	if len(in.Title) < 3 || len(in.Title) > 160 {
		return "title must be 3 to 160 characters"
	}
	if !difficulties[in.Difficulty] {
		return "difficulty must be easy, medium or hard"
	}
	if in.Statement == "" || len(in.Statement) > 20000 {
		return "statement is required and must be under 20000 characters"
	}
	if in.TimeLimitMS == 0 {
		in.TimeLimitMS = 2000
	}
	if in.TimeLimitMS < 500 || in.TimeLimitMS > 10000 {
		return "time limit must be between 500 and 10000 ms"
	}
	if len(in.Tests) == 0 || len(in.Tests) > 100 {
		return "add between 1 and 100 test cases"
	}
	samples := 0
	for _, t := range in.Tests {
		if strings.TrimSpace(t.ExpectedOutput) == "" {
			return "every test case needs an expected output"
		}
		if len(t.Input) > 100000 || len(t.ExpectedOutput) > 100000 {
			return "a test case is too large"
		}
		if t.IsSample {
			samples++
		}
	}
	if samples == 0 {
		return "mark at least one test case as a sample"
	}
	return ""
}

func (h *Handler) categoryID(ctx context.Context, slug string) (int, error) {
	var id int
	err := h.DB.QueryRow(ctx, `SELECT id FROM categories WHERE slug = $1`, slug).Scan(&id)
	return id, err
}

func (h *Handler) uniqueSlug(ctx context.Context, tx pgx.Tx, base string) (string, error) {
	slug := base
	for i := 2; i < 1000; i++ {
		var exists bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM problems WHERE slug = $1)`, slug).Scan(&exists); err != nil {
			return "", err
		}
		if !exists {
			return slug, nil
		}
		slug = base + "-" + strconv.Itoa(i)
	}
	return "", errors.New("could not allocate slug")
}

func insertTests(ctx context.Context, tx pgx.Tx, problemID int64, tests []models.TestInput) error {
	for i, t := range tests {
		if _, err := tx.Exec(ctx,
			`INSERT INTO test_cases (problem_id, input, expected_output, is_sample, position) VALUES ($1, $2, $3, $4, $5)`,
			problemID, t.Input, t.ExpectedOutput, t.IsSample, i+1); err != nil {
			return err
		}
	}
	return nil
}

func (h *Handler) AdminCreateProblem(w http.ResponseWriter, r *http.Request) {
	identity, _ := middleware.IdentityFrom(r.Context())
	var in models.ProblemInput
	if !utils.DecodeLimit(w, r, &in, 4<<20) {
		return
	}
	if msg := validateProblem(&in); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	tx, err := h.DB.Begin(r.Context())
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(r.Context())
	problemID, slug, err := h.insertProblem(r.Context(), tx, in, identity.ID)
	if errors.Is(err, errBadArea) {
		utils.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusCreated, map[string]any{"id": problemID, "slug": slug})
}

func (h *Handler) AdminUpdateProblem(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	var in models.ProblemInput
	if !utils.DecodeLimit(w, r, &in, 4<<20) {
		return
	}
	if msg := validateProblem(&in); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	catID, err := h.categoryID(r.Context(), in.Category)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusBadRequest, "choose a valid area")
		return
	}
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

	tag, err := tx.Exec(r.Context(),
		`UPDATE problems SET title = $2, category_id = $3, difficulty = $4, statement = $5, input_format = $6,
		        output_format = $7, constraints_text = $8, time_limit_ms = $9, published = $10,
		        tags = $11, hints = $12, editorial = $13, updated_at = now()
		 WHERE id = $1`,
		id, in.Title, catID, in.Difficulty, in.Statement, in.InputFormat, in.OutputFormat,
		in.Constraints, in.TimeLimitMS, in.Published, in.Tags, in.Hints, in.Editorial)
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		utils.Error(w, http.StatusNotFound, "problem not found")
		return
	}
	if _, err := tx.Exec(r.Context(), `DELETE FROM test_cases WHERE problem_id = $1`, id); err != nil {
		serverError(w, err)
		return
	}
	if err := insertTests(r.Context(), tx, id, in.Tests); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, map[string]any{"id": id})
}

func (h *Handler) AdminDeleteProblem(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	tag, err := h.DB.Exec(r.Context(), `DELETE FROM problems WHERE id = $1`, id)
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		utils.Error(w, http.StatusNotFound, "problem not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) AdminVerify(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	var in runRequest
	if !utils.Decode(w, r, &in) || !validateRun(w, &in) {
		return
	}
	var limit int
	err = h.DB.QueryRow(r.Context(), `SELECT time_limit_ms FROM problems WHERE id = $1`, id).Scan(&limit)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "problem not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	cases, err := h.loadCases(r.Context(), id, false)
	if err != nil {
		serverError(w, err)
		return
	}
	for i := range cases {
		cases[i].Hidden = false
	}
	report, err := h.Runner.Judge(r.Context(), in.Language, in.Code, cases, executor.Options{TimeLimitMS: limit})
	if err != nil {
		runnerError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, map[string]any{"mode": "verify", "report": report})
}
