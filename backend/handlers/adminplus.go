package handlers

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

var errBadArea = errors.New("choose a valid area")

func cleanTags(tags []string) []string {
	out := []string{}
	seen := map[string]bool{}
	for _, tag := range tags {
		tag = strings.TrimSpace(utils.Clean(tag))
		if tag == "" {
			continue
		}
		slug := utils.Slugify(tag)
		if len(slug) > 40 || seen[slug] || len(out) >= 8 {
			continue
		}
		seen[slug] = true
		out = append(out, slug)
	}
	return out
}

func cleanHints(hints []string) []string {
	out := []string{}
	for _, hint := range hints {
		hint = strings.TrimSpace(utils.Clean(hint))
		if hint == "" || len(out) >= 5 {
			continue
		}
		if len(hint) > 1000 {
			hint = strings.ToValidUTF8(hint[:1000], "")
		}
		out = append(out, hint)
	}
	return out
}

func (h *Handler) insertProblem(ctx context.Context, tx pgx.Tx, in models.ProblemInput, createdBy int64) (int64, string, error) {
	var categoryID int
	err := tx.QueryRow(ctx, `SELECT id FROM categories WHERE slug = $1`, in.Category).Scan(&categoryID)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, "", errBadArea
	}
	if err != nil {
		return 0, "", err
	}
	slug, err := h.uniqueSlug(ctx, tx, utils.Slugify(in.Title))
	if err != nil {
		return 0, "", err
	}
	var problemID int64
	err = tx.QueryRow(ctx,
		`INSERT INTO problems (slug, title, category_id, difficulty, statement, input_format, output_format,
		                       constraints_text, time_limit_ms, published, created_by, tags, hints, editorial)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
		slug, in.Title, categoryID, in.Difficulty, in.Statement, in.InputFormat, in.OutputFormat,
		in.Constraints, in.TimeLimitMS, in.Published, createdBy, in.Tags, in.Hints, in.Editorial).Scan(&problemID)
	if err != nil {
		return 0, "", err
	}
	if err := insertTests(ctx, tx, problemID, in.Tests); err != nil {
		return 0, "", err
	}
	return problemID, slug, nil
}

type importRequest struct {
	Problems []models.ProblemInput `json:"problems"`
}

func (h *Handler) AdminImport(w http.ResponseWriter, r *http.Request) {
	identity, _ := middleware.IdentityFrom(r.Context())
	var in importRequest
	if !utils.DecodeLimit(w, r, &in, 8<<20) {
		return
	}
	if len(in.Problems) == 0 || len(in.Problems) > 100 {
		utils.Error(w, http.StatusBadRequest, "import between 1 and 100 problems at a time")
		return
	}
	for i := range in.Problems {
		if msg := validateProblem(&in.Problems[i]); msg != "" {
			utils.Error(w, http.StatusBadRequest, fmt.Sprintf("problem %d: %s", i+1, msg))
			return
		}
	}
	tx, err := h.DB.Begin(r.Context())
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(r.Context())
	for i, problem := range in.Problems {
		if _, _, err := h.insertProblem(r.Context(), tx, problem, identity.ID); err != nil {
			if errors.Is(err, errBadArea) {
				utils.Error(w, http.StatusBadRequest, fmt.Sprintf("problem %d: %s", i+1, err.Error()))
				return
			}
			serverError(w, err)
			return
		}
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusCreated, map[string]int{"created": len(in.Problems)})
}

type adminUser struct {
	ID        int64     `json:"id"`
	Username  string    `json:"username"`
	Avatar    string    `json:"avatar"`
	Email     string    `json:"email"`
	Role      string    `json:"role"`
	Blocked   bool      `json:"blocked"`
	Verified  bool      `json:"verified"`
	CreatedAt time.Time `json:"createdAt"`
	Solved    int       `json:"solved"`
}

func (h *Handler) AdminUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query(r.Context(),
		`SELECT u.id, u.username, u.avatar, u.email, u.role, u.is_blocked, u.email_verified_at IS NOT NULL, u.created_at,
		        (SELECT count(DISTINCT s.problem_id) FROM submissions s WHERE s.user_id = u.id AND s.verdict = 'accepted')
		 FROM users u
		 WHERE $1::text = '' OR u.username ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%'
		 ORDER BY u.id DESC LIMIT 200`, strings.TrimSpace(r.URL.Query().Get("q")))
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []adminUser{}
	for rows.Next() {
		var u adminUser
		if err := rows.Scan(&u.ID, &u.Username, &u.Avatar, &u.Email, &u.Role, &u.Blocked, &u.Verified, &u.CreatedAt, &u.Solved); err != nil {
			serverError(w, err)
			return
		}
		out = append(out, u)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}

type userUpdate struct {
	Role    *string `json:"role"`
	Blocked *bool   `json:"blocked"`
	// RemovePhoto deletes a photo that breaks the rules.
	RemovePhoto bool `json:"removePhoto"`
}

func (h *Handler) AdminUpdateUser(w http.ResponseWriter, r *http.Request) {
	self, _ := middleware.IdentityFrom(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
		return
	}
	if id == self.ID {
		utils.Error(w, http.StatusBadRequest, "you cannot change your own account here")
		return
	}
	var in userUpdate
	if !utils.Decode(w, r, &in) {
		return
	}
	if in.Role != nil && *in.Role != "user" && *in.Role != "admin" {
		utils.Error(w, http.StatusBadRequest, "role must be user or admin")
		return
	}
	tag, err := h.DB.Exec(r.Context(),
		`UPDATE users SET role = COALESCE($2, role), is_blocked = COALESCE($3, is_blocked),
		        avatar = CASE WHEN $4 THEN '' ELSE avatar END, avatar_image = CASE WHEN $4 THEN NULL ELSE avatar_image END
		 WHERE id = $1`,
		id, in.Role, in.Blocked, in.RemovePhoto)
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		utils.Error(w, http.StatusNotFound, "user not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type problemStat struct {
	ID          int64  `json:"id"`
	Title       string `json:"title"`
	Submissions int    `json:"submissions"`
	Accepted    int    `json:"accepted"`
	Solvers     int    `json:"solvers"`
}

func (h *Handler) AdminStats(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query(r.Context(),
		`SELECT p.id, p.title, count(s.id), count(s.id) FILTER (WHERE s.verdict = 'accepted'),
		        count(DISTINCT s.user_id) FILTER (WHERE s.verdict = 'accepted')
		 FROM problems p LEFT JOIN submissions s ON s.problem_id = p.id
		 GROUP BY p.id ORDER BY count(s.id) DESC, p.id LIMIT 100`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []problemStat{}
	for rows.Next() {
		var p problemStat
		if err := rows.Scan(&p.ID, &p.Title, &p.Submissions, &p.Accepted, &p.Solvers); err != nil {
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
