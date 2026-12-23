package handlers

import (
	"testing"
	"time"
)

func TestWeakPassword(t *testing.T) {
	cases := []struct {
		name, password, username, email string
		weak                            bool
	}{
		{"too short", "short", "user", "u@example.org", true},
		{"common", "Password123", "user", "u@example.org", true},
		{"same as username", "longusername1", "longusername1", "u@example.org", true},
		{"same as email name", "someonelong1", "user", "someonelong1@example.org", true},
		{"too long", string(make([]byte, 80)), "user", "u@example.org", true},
		{"strong", "correct-horse-battery", "user", "u@example.org", false},
	}
	for _, c := range cases {
		if got := weakPassword(c.password, c.username, c.email) != ""; got != c.weak {
			t.Errorf("%s: weak = %v, want %v", c.name, got, c.weak)
		}
	}
}

func TestLooksAutomated(t *testing.T) {
	now := time.Now()
	if !looksAutomated(botFields{Website: "x"}, 0) {
		t.Error("filled honeypot must be flagged")
	}
	if looksAutomated(botFields{}, 0) {
		t.Error("no time check requested, empty fields are fine")
	}
	if !looksAutomated(botFields{StartedAt: now.UnixMilli()}, 3*time.Second) {
		t.Error("instant submission must be flagged")
	}
	if looksAutomated(botFields{StartedAt: now.Add(-10 * time.Second).UnixMilli()}, 3*time.Second) {
		t.Error("a human paced submission must pass")
	}
	if looksAutomated(botFields{StartedAt: now.Add(5 * time.Minute).UnixMilli()}, 3*time.Second) {
		t.Error("a visitor whose clock runs ahead must pass")
	}
	if !looksAutomated(botFields{}, 3*time.Second) {
		t.Error("missing start time must be flagged when a minimum age is required")
	}
}

func TestComputeStreak(t *testing.T) {
	today := time.Date(2026, 11, 25, 0, 0, 0, 0, time.UTC)
	day := func(offset int) time.Time { return today.AddDate(0, 0, -offset) }
	cases := []struct {
		name string
		days []time.Time
		want int
	}{
		{"none", nil, 0},
		{"today only", []time.Time{day(0)}, 1},
		{"three in a row", []time.Time{day(0), day(1), day(2)}, 3},
		{"starts yesterday", []time.Time{day(1), day(2)}, 2},
		{"gap", []time.Time{day(0), day(2)}, 1},
		{"old only", []time.Time{day(5)}, 0},
	}
	for _, c := range cases {
		if got := computeStreak(c.days, today); got != c.want {
			t.Errorf("%s: streak = %d, want %d", c.name, got, c.want)
		}
	}
}

func TestBuildProgress(t *testing.T) {
	today := time.Date(2026, 11, 25, 0, 0, 0, 0, time.UTC)
	solves := map[string]int{"2026-11-25": 2, "2026-11-24": 1, "2026-10-01": 9}
	week := buildProgress("7D", solves, today, today.AddDate(0, -3, 0))
	if len(week) != 7 {
		t.Fatalf("7D must have 7 points, got %d", len(week))
	}
	if week[6].Solved != 2 || week[5].Solved != 1 {
		t.Errorf("unexpected 7D values: %+v", week)
	}
	month := buildProgress("1M", solves, today, today.AddDate(0, -3, 0))
	total := 0
	for _, p := range month {
		total += p.Solved
	}
	if len(month) != 10 || total != 3 {
		t.Errorf("1M: points = %d, total = %d", len(month), total)
	}
}

func TestPercentGrowth(t *testing.T) {
	if got := percentGrowth(5, 10); got == nil || *got != 50 {
		t.Errorf("growth(5,10) = %v", got)
	}
	if percentGrowth(1, 0) != nil {
		t.Error("growth with no baseline must be nil")
	}
}

func TestBadges(t *testing.T) {
	if len(badgesFor(0, 0, 0)) != 0 {
		t.Error("a new user has no badges")
	}
	if len(badgesFor(12, 1, 8)) != 4 {
		t.Errorf("expected 4 badges, got %d", len(badgesFor(12, 1, 8)))
	}
}

func TestCleanTags(t *testing.T) {
	got := cleanTags([]string{"Two Pointers", "two-pointers", " ", "Stack"})
	if len(got) != 2 || got[0] != "two-pointers" || got[1] != "stack" {
		t.Errorf("cleanTags = %v", got)
	}
}
