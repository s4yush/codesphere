package handlers

import (
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"codesphere/middleware"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

var reportReasons = map[string]bool{"spam": true, "abuse": true, "sexual": true, "illegal": true, "other": true}

type reportRequest struct {
	// Exactly one of the three is given.
	Thread   int64  `json:"thread"`
	Comment  int64  `json:"comment"`
	Username string `json:"username"`
	Reason   string `json:"reason"`
	Note     string `json:"note"`
}

// CreateReport tells the administrators about a post or a profile. A second report about the same thing replaces the first.
func (h *Handler) CreateReport(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in reportRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	in.Note = strings.TrimSpace(utils.Clean(in.Note))
	if !reportReasons[in.Reason] {
		utils.Error(w, http.StatusBadRequest, "choose a reason")
		return
	}
	if utf8.RuneCountInString(in.Note) > 500 {
		utils.Error(w, http.StatusBadRequest, "write at most 500 characters")
		return
	}
	var column, table, where string
	var target any
	switch {
	case in.Thread != 0 && in.Comment == 0 && in.Username == "":
		column, table, where, target = "thread_id", "threads", "id = $2 AND user_id <> $1", in.Thread
	case in.Comment != 0 && in.Thread == 0 && in.Username == "":
		column, table, where, target = "comment_id", "comments", "id = $2 AND user_id <> $1 AND deleted_at IS NULL", in.Comment
	case in.Username != "" && in.Thread == 0 && in.Comment == 0:
		column, table, where, target = "person_id", "users", "lower(username) = lower($2) AND id <> $1", in.Username
	default:
		utils.Error(w, http.StatusBadRequest, "say what the report is about")
		return
	}
	tag, err := h.DB.Exec(r.Context(),
		`INSERT INTO reports (user_id, `+column+`, reason, note) SELECT $1, id, $3, $4 FROM `+table+` WHERE `+where+`
		 ON CONFLICT (`+column+`, user_id) DO UPDATE SET reason = EXCLUDED.reason, note = EXCLUDED.note, created_at = now()`,
		id.ID, target, in.Reason, in.Note)
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		utils.Error(w, http.StatusNotFound, "this cannot be reported")
		return
	}
	w.WriteHeader(http.StatusCreated)
}

// Blocks lists the names of the people whose posts the reader does not see.
func (h *Handler) Blocks(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	rows, err := h.DB.Query(r.Context(),
		`SELECT u.username FROM user_blocks b JOIN users u ON u.id = b.blocked_id WHERE b.user_id = $1 ORDER BY lower(u.username)`, id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	names, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		serverError(w, err)
		return
	}
	if names == nil {
		names = []string{}
	}
	utils.JSON(w, http.StatusOK, names)
}

func (h *Handler) BlockUser(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var target int64
	err := h.DB.QueryRow(r.Context(), `SELECT id FROM users WHERE lower(username) = lower($1)`, r.PathValue("username")).Scan(&target)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && target == id.ID) {
		utils.Error(w, http.StatusNotFound, "this person cannot be blocked")
		return
	}
	if err == nil {
		_, err = h.DB.Exec(r.Context(), `INSERT INTO user_blocks (user_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, id.ID, target)
	}
	if err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) UnblockUser(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	if _, err := h.DB.Exec(r.Context(),
		`DELETE FROM user_blocks WHERE user_id = $1 AND blocked_id = (SELECT id FROM users WHERE lower(username) = lower($2))`,
		id.ID, r.PathValue("username")); err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type adminReport struct {
	ID        int64     `json:"id"`
	Reporter  string    `json:"reporter"`
	Reason    string    `json:"reason"`
	Note      string    `json:"note"`
	CreatedAt time.Time `json:"createdAt"`
	// Person wrote what is reported, or is the one reported.
	Person    string `json:"person"`
	ThreadID  *int64 `json:"threadId"`
	CommentID *int64 `json:"commentId"`
	Text      string `json:"text"`
}

func (h *Handler) AdminReports(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query(r.Context(),
		`SELECT r.id, u.username, r.reason, r.note, r.created_at, p.username, COALESCE(r.thread_id, c.thread_id), r.comment_id,
		        left(COALESCE(t.title || E'\n' || t.body, c.body, p.bio), 600)
		 FROM reports r
		 JOIN users u ON u.id = r.user_id
		 LEFT JOIN threads t ON t.id = r.thread_id
		 LEFT JOIN comments c ON c.id = r.comment_id
		 JOIN users p ON p.id = COALESCE(r.person_id, t.user_id, c.user_id)
		 ORDER BY r.id DESC LIMIT 200`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := []adminReport{}
	for rows.Next() {
		var a adminReport
		if err := rows.Scan(&a.ID, &a.Reporter, &a.Reason, &a.Note, &a.CreatedAt, &a.Person, &a.ThreadID, &a.CommentID, &a.Text); err != nil {
			serverError(w, err)
			return
		}
		out = append(out, a)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}

// AdminCloseReport is for a report that has been dealt with. All reports about the same thing are closed together.
func (h *Handler) AdminCloseReport(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if _, err := h.DB.Exec(r.Context(),
		`DELETE FROM reports r USING reports one WHERE one.id = $1
		 AND (r.thread_id = one.thread_id OR r.comment_id = one.comment_id OR r.person_id = one.person_id)`, id); err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
