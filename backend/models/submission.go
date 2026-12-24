package models

import "time"

type Submission struct {
	ID           int64     `json:"id"`
	ProblemSlug  string    `json:"problemSlug"`
	ProblemTitle string    `json:"problemTitle"`
	Difficulty   string    `json:"difficulty"`
	Language     string    `json:"language"`
	Verdict      string    `json:"verdict"`
	Passed       int       `json:"passed"`
	Total        int       `json:"total"`
	RuntimeMS    int       `json:"runtimeMs"`
	MemoryKB     int       `json:"memoryKb"`
	CreatedAt    time.Time `json:"createdAt"`
}

type SubmissionDetail struct {
	Submission
	Code  string `json:"code"`
	Error string `json:"error"`
}
