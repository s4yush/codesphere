package models

import "time"

// ActivityCalendar covers the last 53 weeks. Longest looks at the whole history.
type ActivityCalendar struct {
	Days    map[string]int `json:"days"`
	Active  int            `json:"active"`
	Total   int            `json:"total"`
	Longest int            `json:"longest"`
}

type NameCount struct {
	Name  string `json:"name"`
	Count int    `json:"count"`
}

type Note struct {
	Body      string     `json:"body"`
	UpdatedAt *time.Time `json:"updatedAt"`
}

type SpeedBar struct {
	From   int  `json:"from"`
	To     int  `json:"to"`
	People int  `json:"people"`
	Mine   bool `json:"mine"`
}

type Speed struct {
	Language  string `json:"language"`
	RuntimeMS int    `json:"runtimeMs"`
	// People is the number of other people who solved it in this language.
	People int `json:"people"`
	// FasterThan is the share of them who are slower, in percent, or nil when there is nobody to compare with.
	FasterThan *int       `json:"fasterThan"`
	Bars       []SpeedBar `json:"bars"`
}
