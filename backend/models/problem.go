package models

import "time"

type Category struct {
	ID    int    `json:"id"`
	Slug  string `json:"slug"`
	Name  string `json:"name"`
	Count int    `json:"count"`
}

type ProblemSummary struct {
	ID           int64    `json:"id"`
	Slug         string   `json:"slug"`
	Title        string   `json:"title"`
	Category     string   `json:"category"`
	CategorySlug string   `json:"categorySlug"`
	Difficulty   string   `json:"difficulty"`
	Solved       bool     `json:"solved"`
	Attempted    bool     `json:"attempted"`
	Bookmarked   bool     `json:"bookmarked"`
	Tags         []string `json:"tags"`
	// Acceptance is the share of accepted submissions in percent, or nil before the first one.
	Acceptance *int `json:"acceptance"`
}

type TestCase struct {
	ID             int64  `json:"id,omitempty"`
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
	IsSample       bool   `json:"isSample"`
}

type ProblemDetail struct {
	ProblemSummary
	Statement       string     `json:"statement"`
	InputFormat     string     `json:"inputFormat"`
	OutputFormat    string     `json:"outputFormat"`
	Constraints     string     `json:"constraints"`
	TimeLimitMS     int        `json:"timeLimitMs"`
	Published       bool       `json:"published"`
	Hints           []string   `json:"hints"`
	Editorial       string     `json:"editorial,omitempty"`
	EditorialLocked bool       `json:"editorialLocked"`
	Discussions     int        `json:"discussions"`
	Prev            string     `json:"prev,omitempty"`
	Next            string     `json:"next,omitempty"`
	Samples         []TestCase `json:"samples,omitempty"`
	Tests           []TestCase `json:"tests,omitempty"`
}

type AdminProblemRow struct {
	ID           int64     `json:"id"`
	Slug         string    `json:"slug"`
	Title        string    `json:"title"`
	Category     string    `json:"category"`
	CategorySlug string    `json:"categorySlug"`
	Difficulty   string    `json:"difficulty"`
	Published    bool      `json:"published"`
	TestCount    int       `json:"testCount"`
	CreatedAt    time.Time `json:"createdAt"`
}

type TestInput struct {
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
	IsSample       bool   `json:"isSample"`
}

type ProblemInput struct {
	Title        string      `json:"title"`
	Category     string      `json:"category"`
	Difficulty   string      `json:"difficulty"`
	Statement    string      `json:"statement"`
	InputFormat  string      `json:"inputFormat"`
	OutputFormat string      `json:"outputFormat"`
	Constraints  string      `json:"constraints"`
	TimeLimitMS  int         `json:"timeLimitMs"`
	Published    bool        `json:"published"`
	Tags         []string    `json:"tags"`
	Hints        []string    `json:"hints"`
	Editorial    string      `json:"editorial"`
	Tests        []TestInput `json:"tests"`
}
