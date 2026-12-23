package models

import "time"

type RoadmapProblem struct {
	Slug       string `json:"slug"`
	Title      string `json:"title"`
	Difficulty string `json:"difficulty"`
	Solved     bool   `json:"solved"`
}

type RoadmapStep struct {
	Key      string           `json:"key"`
	Title    string           `json:"title"`
	Summary  string           `json:"summary"`
	Tags     []string         `json:"tags"`
	Solved   int              `json:"solved"`
	Total    int              `json:"total"`
	Problems []RoadmapProblem `json:"problems"`
}

type Roadmap struct {
	Steps  []RoadmapStep `json:"steps"`
	Solved int           `json:"solved"`
	Total  int           `json:"total"`
}

type MockProblem struct {
	Slug       string `json:"slug"`
	Title      string `json:"title"`
	Difficulty string `json:"difficulty"`
	Available  bool   `json:"available"`
	Solved     bool   `json:"solved"`
	Tries      int    `json:"tries"`
	// SolvedAfter is the number of seconds between the start and the first accepted answer.
	SolvedAfter *int `json:"solvedAfter"`
	// SolvedBefore tells the page not to show an old solution while the test runs.
	SolvedBefore bool `json:"solvedBefore"`
}

type MockTest struct {
	ID        int64     `json:"id"`
	Level     string    `json:"level"`
	Minutes   int       `json:"minutes"`
	StartedAt time.Time `json:"startedAt"`
	Running   bool      `json:"running"`
	// SecondsLeft spares the page from comparing the visitor's clock with ours.
	SecondsLeft int           `json:"secondsLeft"`
	SecondsUsed int           `json:"secondsUsed"`
	Solved      int           `json:"solved"`
	Total       int           `json:"total"`
	Problems    []MockProblem `json:"problems"`
}

type MockOverview struct {
	Running   *MockTest      `json:"running"`
	History   []MockTest     `json:"history"`
	Available map[string]int `json:"available"`
}

type MockInput struct {
	Level   string `json:"level"`
	Count   int    `json:"count"`
	Minutes int    `json:"minutes"`
}
