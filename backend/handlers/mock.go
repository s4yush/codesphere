package handlers

import (
	"context"
	"fmt"
	"net/http"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"
)

const mockHistory = 20

var mockLevels = map[string]bool{"easy": true, "medium": true, "hard": true, "mixed": true}

// loadMockTests reads the newest tests of a user, or one of them, with the results so far.
func (h *Handler) loadMockTests(ctx context.Context, userID, testID int64, limit int) ([]models.MockTest, error) {
	// A test that ran out of time while nobody was looking ends at its deadline.
	if _, err := h.DB.Exec(ctx,
		`UPDATE mock_tests SET finished_at = ends_at WHERE user_id = $1 AND finished_at IS NULL AND ends_at <= now()`, userID); err != nil {
		return nil, err
	}
	rows, err := h.DB.Query(ctx,
		`WITH t AS (
			SELECT *, COALESCE(finished_at, ends_at) AS closes FROM mock_tests
			WHERE user_id = $1 AND ($2::bigint = 0 OR id = $2) ORDER BY id DESC LIMIT $3
		 )
		 SELECT t.id, t.level, t.minutes, t.started_at, t.finished_at IS NULL,
		        CASE WHEN t.finished_at IS NULL THEN CEIL(GREATEST(0, EXTRACT(EPOCH FROM t.ends_at - now())))::int ELSE 0 END,
		        EXTRACT(EPOCH FROM LEAST(now(), t.closes) - t.started_at)::int,
		        p.slug, p.title, p.difficulty, p.published, count(s.id),
		        EXTRACT(EPOCH FROM min(s.created_at) FILTER (WHERE s.verdict = 'accepted') - t.started_at)::int,
		        EXISTS (SELECT 1 FROM submissions b WHERE b.problem_id = p.id AND b.user_id = $1 AND b.verdict = 'accepted' AND b.created_at < t.started_at)
		 FROM t JOIN mock_test_problems m ON m.test_id = t.id JOIN problems p ON p.id = m.problem_id
		 LEFT JOIN submissions s ON s.problem_id = p.id AND s.user_id = $1 AND s.created_at >= t.started_at AND s.created_at <= t.closes
		 GROUP BY t.id, t.level, t.minutes, t.started_at, t.finished_at, t.ends_at, t.closes, p.id, m.position
		 ORDER BY t.id DESC, m.position`, userID, testID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.MockTest{}
	for rows.Next() {
		var t models.MockTest
		var p models.MockProblem
		if err := rows.Scan(&t.ID, &t.Level, &t.Minutes, &t.StartedAt, &t.Running, &t.SecondsLeft, &t.SecondsUsed,
			&p.Slug, &p.Title, &p.Difficulty, &p.Available, &p.Tries, &p.SolvedAfter, &p.SolvedBefore); err != nil {
			return nil, err
		}
		p.Solved = p.SolvedAfter != nil
		if len(out) == 0 || out[len(out)-1].ID != t.ID {
			out = append(out, t)
		}
		test := &out[len(out)-1]
		test.Problems = append(test.Problems, p)
		test.Total++
		if p.Solved {
			test.Solved++
		}
	}
	return out, rows.Err()
}

func (h *Handler) sendMockTest(w http.ResponseWriter, r *http.Request, status int, testID int64) {
	id, _ := middleware.IdentityFrom(r.Context())
	tests, err := h.loadMockTests(r.Context(), id.ID, testID, 1)
	if err != nil {
		serverError(w, err)
		return
	}
	if len(tests) == 0 {
		utils.Error(w, http.StatusNotFound, "mock test not found")
		return
	}
	utils.JSON(w, status, tests[0])
}

func (h *Handler) MockTests(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	tests, err := h.loadMockTests(r.Context(), id.ID, 0, mockHistory+1)
	if err != nil {
		serverError(w, err)
		return
	}
	out := models.MockOverview{History: []models.MockTest{}, Available: map[string]int{"easy": 0, "medium": 0, "hard": 0}}
	for i := range tests {
		if tests[i].Running {
			out.Running = &tests[i]
		} else {
			out.History = append(out.History, tests[i])
		}
	}
	rows, err := h.DB.Query(r.Context(), `SELECT difficulty, count(*) FROM problems WHERE published GROUP BY difficulty`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	for rows.Next() {
		var difficulty string
		var n int
		if err := rows.Scan(&difficulty, &n); err != nil {
			serverError(w, err)
			return
		}
		out.Available[difficulty] = n
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}

func (h *Handler) MockTest(w http.ResponseWriter, r *http.Request) {
	if testID, ok := pathID(w, r); ok && testID > 0 {
		h.sendMockTest(w, r, http.StatusOK, testID)
	} else if ok {
		utils.Error(w, http.StatusNotFound, "mock test not found")
	}
}

func (h *Handler) StartMockTest(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	var in models.MockInput
	if !utils.Decode(w, r, &in) {
		return
	}
	if !mockLevels[in.Level] || in.Count < 1 || in.Count > 6 || in.Minutes < 10 || in.Minutes > 180 {
		utils.Error(w, http.StatusBadRequest, "choose a level, 1 to 6 questions and 10 to 180 minutes")
		return
	}
	if !h.allowed(w, r) {
		return
	}
	// Close an expired test first, it would count as the one running test an account may have.
	if _, err := h.loadMockTests(r.Context(), id.ID, 0, 1); err != nil {
		serverError(w, err)
		return
	}
	tx, err := h.DB.Begin(r.Context())
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback(r.Context())
	var testID int64
	err = tx.QueryRow(r.Context(),
		`INSERT INTO mock_tests (user_id, level, minutes, ends_at) VALUES ($1, $2, $3, now() + make_interval(mins => $3)) RETURNING id`,
		id.ID, in.Level, in.Minutes).Scan(&testID)
	if pgCode(err) == "23505" {
		utils.Error(w, http.StatusConflict, "you already have a mock test running")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	// Unsolved questions come first. A mixed test takes turns between the difficulties.
	tag, err := tx.Exec(r.Context(),
		`WITH pool AS (
			SELECT p.id, p.difficulty, row_number() OVER (
				PARTITION BY p.difficulty
				ORDER BY EXISTS (SELECT 1 FROM submissions s WHERE s.problem_id = p.id AND s.user_id = $2 AND s.verdict = 'accepted'), random()
			) AS turn
			FROM problems p WHERE p.published AND ($3::text = 'mixed' OR p.difficulty = $3)
		 ),
		 picked AS (SELECT id, difficulty FROM pool ORDER BY turn, random() LIMIT $4)
		 INSERT INTO mock_test_problems (test_id, problem_id, position)
		 SELECT $1, id, row_number() OVER (ORDER BY array_position(ARRAY['easy', 'medium', 'hard']::text[], difficulty::text), random()) FROM picked`,
		testID, id.ID, in.Level, in.Count)
	if err != nil {
		serverError(w, err)
		return
	}
	if n := tag.RowsAffected(); n < int64(in.Count) {
		utils.Error(w, http.StatusConflict, fmt.Sprintf("there are only %d questions of this level, choose fewer or another level", n))
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		serverError(w, err)
		return
	}
	h.sendMockTest(w, r, http.StatusCreated, testID)
}

func (h *Handler) FinishMockTest(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	testID, ok := pathID(w, r)
	if !ok {
		return
	}
	if _, err := h.DB.Exec(r.Context(),
		`UPDATE mock_tests SET finished_at = LEAST(now(), ends_at) WHERE id = $1 AND user_id = $2 AND finished_at IS NULL`, testID, id.ID); err != nil {
		serverError(w, err)
		return
	}
	h.sendMockTest(w, r, http.StatusOK, testID)
}
