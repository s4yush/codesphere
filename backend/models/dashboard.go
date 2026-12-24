package models

import "time"

type DashboardUser struct {
	Username string    `json:"username"`
	JoinedAt time.Time `json:"joinedAt"`
}

type DashboardStats struct {
	TotalProblems int      `json:"totalProblems"`
	Solved        int      `json:"solved"`
	Accuracy      float64  `json:"accuracy"`
	Rank          *int     `json:"rank"`
	TotalDelta    *float64 `json:"totalDelta"`
	SolvedDelta   *float64 `json:"solvedDelta"`
	AccuracyDelta *float64 `json:"accuracyDelta"`
}

type ProgressPoint struct {
	Label  string `json:"label"`
	Solved int    `json:"solved"`
}

type Distribution struct {
	Easy   int `json:"easy"`
	Medium int `json:"medium"`
	Hard   int `json:"hard"`
	Total  int `json:"total"`
}

type Skill struct {
	Name    string `json:"name"`
	Solved  int    `json:"solved"`
	Total   int    `json:"total"`
	Percent int    `json:"percent"`
}

type Activity struct {
	ID         int64     `json:"id"`
	Slug       string    `json:"slug"`
	Title      string    `json:"title"`
	Difficulty string    `json:"difficulty"`
	Verdict    string    `json:"verdict"`
	At         time.Time `json:"at"`
}

type LeaderRow struct {
	Rank     int    `json:"rank"`
	Username string `json:"username"`
	Avatar   string `json:"avatar"`
	Country  string `json:"country"`
	Solved   int    `json:"solved"`
	Points   int    `json:"points"`
}

type Series struct {
	Problems []int     `json:"problems"`
	Solved   []int     `json:"solved"`
	Accuracy []float64 `json:"accuracy"`
}

type Dashboard struct {
	User         DashboardUser    `json:"user"`
	Streak       int              `json:"streak"`
	Stats        DashboardStats   `json:"stats"`
	Progress     []ProgressPoint  `json:"progress"`
	Distribution Distribution     `json:"distribution"`
	SolvedBy     Distribution     `json:"solvedBy"`
	Calendar     ActivityCalendar `json:"calendar"`
	Skills       []Skill          `json:"skills"`
	Activity     []Activity       `json:"activity"`
	Leaders      []LeaderRow      `json:"leaders"`
	Me           *LeaderRow       `json:"me"`
	Ranked       int              `json:"ranked"`
	Series       Series           `json:"series"`
}
