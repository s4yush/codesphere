package handlers

import (
	"strings"
	"testing"
	"time"

	"codesphere/models"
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

func TestLongestStreak(t *testing.T) {
	day := func(n int) time.Time { return time.Date(2026, 12, n, 0, 0, 0, 0, time.UTC) }
	cases := []struct {
		name string
		days []time.Time
		want int
	}{
		{"none", nil, 0},
		{"one", []time.Time{day(3)}, 1},
		{"the longer run is the first one", []time.Time{day(1), day(2), day(3), day(6), day(7)}, 3},
		{"over a month end", []time.Time{day(30), day(31), day(32)}, 3},
	}
	for _, c := range cases {
		if got := longestStreak(c.days); got != c.want {
			t.Errorf("%s: longest = %d, want %d", c.name, got, c.want)
		}
	}
}

func TestCompare(t *testing.T) {
	alone := models.Measure{Value: 40}
	compare(&alone, nil)
	if alone.Beats != nil || len(alone.Bars) != 0 {
		t.Errorf("nobody to compare with: %+v", alone)
	}
	s := models.Measure{Value: 50}
	compare(&s, []int{10, 50, 90, 1500})
	if *s.Beats != 50 || s.Best {
		t.Errorf("beats %d%%, want 50%%", *s.Beats)
	}
	people, mine := 0, 0
	for _, bar := range s.Bars {
		people += bar.People
		if bar.Mine {
			mine++
		}
	}
	if people != 4 || mine != 1 || len(s.Bars) > 12 {
		t.Errorf("bars: %+v", s.Bars)
	}
	before := 4
	again := models.Measure{Value: 5, Previous: &before}
	compare(&again, []int{9})
	if *again.Beats != 100 || again.Best {
		t.Errorf("slower than before: %+v", again)
	}
	same := models.Measure{Value: 5}
	compare(&same, []int{5, 5})
	if *same.Beats != 0 || !same.Best || len(same.Bars) != 1 {
		t.Errorf("equal times: %+v", same)
	}
}

func TestProfileText(t *testing.T) {
	text := func(s string) *string { return &s }
	good := []profileRequest{
		{}, {Website: text("https://example.org/me"), Github: text("octo-cat"), Bio: text("Hi")}, {Website: text(""), Github: text("")},
		{Country: text("IN"), Linkedin: text("ann-lee-42")}, {Country: text(""), Linkedin: text("")},
	}
	for _, in := range good {
		if message := profileText(&in); message != "" {
			t.Errorf("%+v: %s", in, message)
		}
	}
	bad := []profileRequest{
		{Website: text("javascript:alert(1)")}, {Website: text("example.org")}, {Website: text("https://user:pass@example.org")},
		{Github: text("https://github.com/x")}, {Github: text("-x")}, {Bio: text(strings.Repeat("a", 201))}, {Location: text(strings.Repeat("a", 61))},
		{Country: text("India")}, {Country: text("ZZ")}, {Country: text("in")}, {FullName: text(strings.Repeat("a", 61))}, {Work: text(strings.Repeat("a", 81))},
		{Linkedin: text("https://evil.example/in/ann")}, {Linkedin: text("a b")}, {Linkedin: text("linkedin.com/in/..%2f..")},
	}
	for i, in := range bad {
		if profileText(&in) == "" {
			t.Errorf("case %d must be refused", i)
		}
	}
}

func TestLinkedinAddress(t *testing.T) {
	for in, want := range map[string]string{
		"https://www.linkedin.com/in/ann-lee-42/": "ann-lee-42", "linkedin.com/in/ann?trk=x": "ann",
		"https://in.linkedin.com/in/jos%C3%A9": "josé", "ann_lee": "ann_lee",
	} {
		got := in
		if message := profileText(&profileRequest{Linkedin: &got}); message != "" || got != want {
			t.Errorf("%q: %q %s, want %q", in, got, message, want)
		}
	}
}
