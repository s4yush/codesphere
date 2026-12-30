package models

import "time"

type ProblemLink struct {
	Slug  string `json:"slug"`
	Title string `json:"title"`
}

type Author struct {
	Username string `json:"username"`
	Avatar   string `json:"avatar"`
	Country  string `json:"country"`
	Admin    bool   `json:"admin"`
}

type ThreadSummary struct {
	ID        int64        `json:"id"`
	Title     string       `json:"title"`
	Topic     string       `json:"topic"`
	Author    Author       `json:"author"`
	Problem   *ProblemLink `json:"problem"`
	Votes     int          `json:"votes"`
	Voted     bool         `json:"voted"`
	Replies   int          `json:"replies"`
	Pinned    bool         `json:"pinned"`
	Locked    bool         `json:"locked"`
	CreatedAt time.Time    `json:"createdAt"`
	ActiveAt  time.Time    `json:"activeAt"`
}

type ThreadPage struct {
	Threads []ThreadSummary `json:"threads"`
	Total   int             `json:"total"`
	Page    int             `json:"page"`
	Pages   int             `json:"pages"`
}

type Comment struct {
	ID       int64  `json:"id"`
	ParentID *int64 `json:"parentId"`
	Author   Author `json:"author"`
	Body     string `json:"body"`
	Votes    int    `json:"votes"`
	Voted    bool   `json:"voted"`
	Mine     bool   `json:"mine"`
	Deleted  bool   `json:"deleted"`
	// Hidden is true when the reader has blocked the author.
	Hidden    bool       `json:"hidden"`
	CreatedAt time.Time  `json:"createdAt"`
	EditedAt  *time.Time `json:"editedAt"`
}

type Thread struct {
	ThreadSummary
	Body     string     `json:"body"`
	Mine     bool       `json:"mine"`
	EditedAt *time.Time `json:"editedAt"`
	Comments []Comment  `json:"comments"`
}

type ThreadInput struct {
	Title   string `json:"title"`
	Body    string `json:"body"`
	Topic   string `json:"topic"`
	Problem string `json:"problem"`
}
