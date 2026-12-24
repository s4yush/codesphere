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

// Measure is the time in milliseconds or the memory in kilobytes of an accepted answer, next to everyone else's best.
type Measure struct {
	Value int `json:"value"`
	// Beats is the share of other people who needed more, in percent, or nil when there is nobody to compare with.
	Beats *int `json:"beats"`
	// Best is true when nobody needed less, also not the same person before.
	Best bool `json:"best"`
	// Previous is the best earlier answer of the same person.
	Previous *int       `json:"previous"`
	Bars     []SpeedBar `json:"bars"`
}

type Speed struct {
	Language string `json:"language"`
	// People is the number of other people who solved it in this language.
	People  int     `json:"people"`
	Runtime Measure `json:"runtime"`
	// Memory has the value 0 for old answers, which were not measured this way and are not compared.
	Memory Measure `json:"memory"`
}
