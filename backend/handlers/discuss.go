package handlers

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

const (
	threadsPerPage = 20
	maxComments    = 500
	maxThreadBody  = 20000
	maxCommentBody = 8000
	offensiveText  = "this text has a word that is not allowed here"
)

var threadTopics = map[string]bool{"general": true, "help": true, "solution": true, "interview": true, "feedback": true}

// Pinned threads stay on top in every order.
var threadOrders = map[string]string{
	"active": "t.active_at DESC",
	"new":    "t.created_at DESC",
	"top":    "votes DESC, t.created_at DESC",
}

const threadColumns = `t.id, t.title, t.topic, u.username, u.avatar, u.country, u.role = 'admin', p.slug, p.title,
	(SELECT count(*) FROM thread_votes v WHERE v.thread_id = t.id) AS votes,
	EXISTS (SELECT 1 FROM thread_votes v WHERE v.thread_id = t.id AND v.user_id = $1),
	(SELECT count(*) FROM comments c WHERE c.thread_id = t.id AND c.deleted_at IS NULL),
	t.pinned, t.locked, t.created_at, t.active_at`

const threadTables = `threads t JOIN users u ON u.id = t.user_id LEFT JOIN problems p ON p.id = t.problem_id AND p.published`

func scanThread(row pgx.Row, t *models.ThreadSummary, more ...any) error {
	var slug, title *string
	fields := []any{&t.ID, &t.Title, &t.Topic, &t.Author.Username, &t.Author.Avatar, &t.Author.Country, &t.Author.Admin, &slug, &title,
		&t.Votes, &t.Voted, &t.Replies, &t.Pinned, &t.Locked, &t.CreatedAt, &t.ActiveAt}
	if err := row.Scan(append(fields, more...)...); err != nil {
		return err
	}
	if slug != nil && title != nil {
		t.Problem = &models.ProblemLink{Slug: *slug, Title: *title}
	}
	return nil
}

func pathID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		utils.Error(w, http.StatusBadRequest, "invalid id")
	}
	return id, err == nil
}

func (h *Handler) ListThreads(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	q := r.URL.Query()
	page, err := strconv.Atoi(q.Get("page"))
	if err != nil || page < 1 || page > 10000 {
		page = 1
	}
	order, ok := threadOrders[q.Get("sort")]
	if !ok {
		order = threadOrders["active"]
	}
	search := strings.TrimSpace(q.Get("q"))
	if len(search) > 100 {
		search = strings.ToValidUTF8(search[:100], "")
	}
	rows, err := h.DB.Query(r.Context(),
		`SELECT `+threadColumns+`, count(*) OVER ()
		 FROM `+threadTables+`
		 WHERE ($2::text = '' OR t.topic = $2)
		   AND ($3::text = '' OR p.slug = $3)
		   AND ($4::text = '' OR strpos(lower(t.title), lower($4)) > 0 OR strpos(lower(t.body), lower($4)) > 0)
		   AND (NOT $5::boolean OR t.user_id = $1)
		   AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.user_id = $1 AND b.blocked_id = t.user_id)
		 ORDER BY t.pinned DESC, `+order+`, t.id DESC LIMIT $6 OFFSET $7`,
		id.ID, q.Get("topic"), q.Get("problem"), search, q.Get("mine") == "1", threadsPerPage, (page-1)*threadsPerPage)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := models.ThreadPage{Threads: []models.ThreadSummary{}, Page: page, Pages: 1}
	for rows.Next() {
		var t models.ThreadSummary
		if err := scanThread(rows, &t, &out.Total); err != nil {
			serverError(w, err)
			return
		}
		out.Threads = append(out.Threads, t)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	if out.Total > 0 {
		out.Pages = (out.Total + threadsPerPage - 1) / threadsPerPage
	}
	utils.JSON(w, http.StatusOK, out)
}

func (h *Handler) loadThread(ctx context.Context, userID, threadID int64) (models.Thread, error) {
	var t models.Thread
	row := h.DB.QueryRow(ctx,
		`SELECT `+threadColumns+`, t.body, t.user_id = $1, t.edited_at FROM `+threadTables+`
		 WHERE t.id = $2 AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.user_id = $1 AND b.blocked_id = t.user_id)`, userID, threadID)
	if err := scanThread(row, &t.ThreadSummary, &t.Body, &t.Mine, &t.EditedAt); err != nil {
		return t, err
	}
	rows, err := h.DB.Query(ctx,
		`SELECT c.id, c.parent_id, u.username, u.avatar, u.country, u.role = 'admin', c.body,
		        (SELECT count(*) FROM comment_votes v WHERE v.comment_id = c.id),
		        EXISTS (SELECT 1 FROM comment_votes v WHERE v.comment_id = c.id AND v.user_id = $1),
		        c.user_id = $1, c.deleted_at IS NOT NULL, c.created_at, c.edited_at,
		        EXISTS (SELECT 1 FROM user_blocks b WHERE b.user_id = $1 AND b.blocked_id = c.user_id)
		 FROM comments c JOIN users u ON u.id = c.user_id
		 WHERE c.thread_id = $2 ORDER BY c.id LIMIT $3`, userID, threadID, maxComments)
	if err != nil {
		return t, err
	}
	defer rows.Close()
	t.Comments = []models.Comment{}
	for rows.Next() {
		var c models.Comment
		if err := rows.Scan(&c.ID, &c.ParentID, &c.Author.Username, &c.Author.Avatar, &c.Author.Country, &c.Author.Admin, &c.Body, &c.Votes, &c.Voted,
			&c.Mine, &c.Deleted, &c.CreatedAt, &c.EditedAt, &c.Hidden); err != nil {
			return t, err
		}
		if c.Deleted {
			c.Author, c.Votes, c.Voted, c.Mine = models.Author{}, 0, false, false
		}
		if c.Hidden {
			c.Author, c.Body = models.Author{}, ""
		}
		t.Comments = append(t.Comments, c)
	}
	return t, rows.Err()
}

// sendThread answers with the whole thread, so the page always shows what was really saved.
func (h *Handler) sendThread(w http.ResponseWriter, r *http.Request, status int, threadID int64) {
	id, _ := middleware.IdentityFrom(r.Context())
	t, err := h.loadThread(r.Context(), id.ID, threadID)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "discussion not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, status, t)
}

func (h *Handler) GetThread(w http.ResponseWriter, r *http.Request) {
	if threadID, ok := pathID(w, r); ok {
		h.sendThread(w, r, http.StatusOK, threadID)
	}
}

func cleanBody(s string) string {
	return strings.TrimSpace(strings.ReplaceAll(utils.Clean(s), "\r\n", "\n"))
}

func validateThread(in *models.ThreadInput) string {
	in.Title = strings.Join(strings.Fields(utils.Clean(in.Title)), " ")
	in.Body = cleanBody(in.Body)
	switch {
	case utf8.RuneCountInString(in.Title) < 5 || utf8.RuneCountInString(in.Title) > 150:
		return "title must be 5 to 150 characters"
	case in.Body == "":
		return "write something before you post"
	case utf8.RuneCountInString(in.Body) > maxThreadBody:
		return "this post is too long"
	case !threadTopics[in.Topic]:
		return "choose a topic"
	case utils.Offensive(in.Title) || utils.Offensive(in.Body):
		return offensiveText
	}
	return ""
}

func (h *Handler) CreateThread(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in models.ThreadInput
	if !utils.Decode(w, r, &in) {
		return
	}
	if msg := validateThread(&in); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	if !h.allowed(w, r) {
		return
	}
	var problemID *int64
	if in.Problem != "" {
		p, err := h.problemRef(r.Context(), in.Problem)
		if errors.Is(err, pgx.ErrNoRows) {
			utils.Error(w, http.StatusBadRequest, "problem not found")
			return
		}
		if err != nil {
			serverError(w, err)
			return
		}
		problemID = &p.ID
	}
	var threadID int64
	err := h.DB.QueryRow(r.Context(),
		`INSERT INTO threads (user_id, problem_id, topic, title, body) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
		id.ID, problemID, in.Topic, in.Title, in.Body).Scan(&threadID)
	if err != nil {
		serverError(w, err)
		return
	}
	h.sendThread(w, r, http.StatusCreated, threadID)
}

func (h *Handler) UpdateThread(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	threadID, ok := pathID(w, r)
	if !ok {
		return
	}
	var in models.ThreadInput
	if !utils.Decode(w, r, &in) {
		return
	}
	if msg := validateThread(&in); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	tag, err := h.DB.Exec(r.Context(),
		`UPDATE threads SET title = $3, body = $4, topic = $5, edited_at = now() WHERE id = $1 AND user_id = $2`,
		threadID, id.ID, in.Title, in.Body, in.Topic)
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		utils.Error(w, http.StatusNotFound, "discussion not found")
		return
	}
	h.sendThread(w, r, http.StatusOK, threadID)
}

func (h *Handler) DeleteThread(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	threadID, ok := pathID(w, r)
	if !ok {
		return
	}
	admin, err := h.IsAdmin(r.Context(), id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	tag, err := h.DB.Exec(r.Context(), `DELETE FROM threads WHERE id = $1 AND (user_id = $2 OR $3)`, threadID, id.ID, admin)
	if err != nil {
		serverError(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		utils.Error(w, http.StatusNotFound, "discussion not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type threadFlags struct {
	Pinned *bool `json:"pinned"`
	Locked *bool `json:"locked"`
}

func (h *Handler) AdminUpdateThread(w http.ResponseWriter, r *http.Request) {
	threadID, ok := pathID(w, r)
	if !ok {
		return
	}
	var in threadFlags
	if !utils.Decode(w, r, &in) {
		return
	}
	if _, err := h.DB.Exec(r.Context(),
		`UPDATE threads SET pinned = COALESCE($2, pinned), locked = COALESCE($3, locked) WHERE id = $1`,
		threadID, in.Pinned, in.Locked); err != nil {
		serverError(w, err)
		return
	}
	h.sendThread(w, r, http.StatusOK, threadID)
}

type commentInput struct {
	Body     string `json:"body"`
	ParentID *int64 `json:"parentId"`
}

func validateComment(in *commentInput) string {
	in.Body = cleanBody(in.Body)
	if in.Body == "" {
		return "write something before you post"
	}
	if utf8.RuneCountInString(in.Body) > maxCommentBody {
		return "this comment is too long"
	}
	if utils.Offensive(in.Body) {
		return offensiveText
	}
	return ""
}

func (h *Handler) CreateComment(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	threadID, ok := pathID(w, r)
	if !ok {
		return
	}
	var in commentInput
	if !utils.Decode(w, r, &in) {
		return
	}
	if msg := validateComment(&in); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	if !h.allowed(w, r) {
		return
	}
	admin, err := h.IsAdmin(r.Context(), id.ID)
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
	var locked bool
	var comments int
	err = tx.QueryRow(r.Context(), `SELECT locked, (SELECT count(*) FROM comments WHERE thread_id = $1) FROM threads WHERE id = $1 FOR UPDATE`,
		threadID).Scan(&locked, &comments)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "discussion not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if locked && !admin {
		utils.Error(w, http.StatusForbidden, "this discussion is locked")
		return
	}
	if comments >= maxComments {
		utils.Error(w, http.StatusConflict, "this discussion is full, start a new one")
		return
	}
	var parentID *int64
	if in.ParentID != nil {
		// A reply to a reply joins the same conversation instead of nesting deeper.
		err := tx.QueryRow(r.Context(),
			`SELECT COALESCE(parent_id, id) FROM comments WHERE id = $1 AND thread_id = $2 AND deleted_at IS NULL`,
			*in.ParentID, threadID).Scan(&parentID)
		if errors.Is(err, pgx.ErrNoRows) {
			utils.Error(w, http.StatusConflict, "the comment you are answering was deleted")
			return
		}
		if err != nil {
			serverError(w, err)
			return
		}
	}
	if _, err := tx.Exec(r.Context(),
		`INSERT INTO comments (thread_id, parent_id, user_id, body) VALUES ($1, $2, $3, $4)`, threadID, parentID, id.ID, in.Body); err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(), `UPDATE threads SET active_at = now() WHERE id = $1`, threadID); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	h.sendThread(w, r, http.StatusCreated, threadID)
}

func (h *Handler) UpdateComment(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	commentID, ok := pathID(w, r)
	if !ok {
		return
	}
	var in commentInput
	if !utils.Decode(w, r, &in) {
		return
	}
	if msg := validateComment(&in); msg != "" {
		utils.Error(w, http.StatusBadRequest, msg)
		return
	}
	var threadID int64
	err := h.DB.QueryRow(r.Context(),
		`UPDATE comments SET body = $3, edited_at = now() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING thread_id`,
		commentID, id.ID, in.Body).Scan(&threadID)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "comment not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	h.sendThread(w, r, http.StatusOK, threadID)
}

// DeleteComment keeps an empty place for a comment that has replies, so the replies survive.
func (h *Handler) DeleteComment(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	commentID, ok := pathID(w, r)
	if !ok {
		return
	}
	admin, err := h.IsAdmin(r.Context(), id.ID)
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
	var threadID int64
	err = tx.QueryRow(r.Context(),
		`SELECT t.id FROM threads t WHERE t.id = (SELECT thread_id FROM comments WHERE id = $1 AND (user_id = $2 OR $3) AND deleted_at IS NULL) FOR UPDATE`,
		commentID, id.ID, admin).Scan(&threadID)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "comment not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(),
		`UPDATE comments SET body = '', deleted_at = now() WHERE id = $1 AND EXISTS (SELECT 1 FROM comments r WHERE r.parent_id = $1)`, commentID); err != nil {
		serverError(w, err)
		return
	}
	if _, err := tx.Exec(r.Context(), `DELETE FROM comments WHERE id = $1 AND deleted_at IS NULL`, commentID); err != nil {
		serverError(w, err)
		return
	}
	// Once the last reply is gone, the empty place above it can go too.
	if _, err := tx.Exec(r.Context(),
		`DELETE FROM comments c WHERE c.thread_id = $1 AND c.deleted_at IS NOT NULL
		 AND NOT EXISTS (SELECT 1 FROM comments r WHERE r.parent_id = c.id)`, threadID); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	h.sendThread(w, r, http.StatusOK, threadID)
}

type voteResult struct {
	Votes int  `json:"votes"`
	Voted bool `json:"voted"`
}

// vote adds (PUT) or removes (DELETE) the vote of the person asking.
func (h *Handler) vote(w http.ResponseWriter, r *http.Request, add, remove, count string) {
	id, _ := middleware.IdentityFrom(r.Context())
	target, ok := pathID(w, r)
	if !ok {
		return
	}
	out := voteResult{Voted: r.Method == http.MethodPut}
	change := remove
	if out.Voted {
		change = add
	}
	if _, err := h.DB.Exec(r.Context(), change, target, id.ID); err != nil {
		serverError(w, err)
		return
	}
	if err := h.DB.QueryRow(r.Context(), count, target).Scan(&out.Votes); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}

func (h *Handler) VoteThread(w http.ResponseWriter, r *http.Request) {
	h.vote(w, r,
		`INSERT INTO thread_votes (thread_id, user_id) SELECT id, $2 FROM threads WHERE id = $1 ON CONFLICT DO NOTHING`,
		`DELETE FROM thread_votes WHERE thread_id = $1 AND user_id = $2`,
		`SELECT count(*) FROM thread_votes WHERE thread_id = $1`)
}

func (h *Handler) VoteComment(w http.ResponseWriter, r *http.Request) {
	h.vote(w, r,
		`INSERT INTO comment_votes (comment_id, user_id) SELECT id, $2 FROM comments WHERE id = $1 AND deleted_at IS NULL ON CONFLICT DO NOTHING`,
		`DELETE FROM comment_votes WHERE comment_id = $1 AND user_id = $2`,
		`SELECT count(*) FROM comment_votes WHERE comment_id = $1`)
}
