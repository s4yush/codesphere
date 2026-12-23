package executor

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func TestNormalize(t *testing.T) {
	cases := []struct{ in, want string }{
		{"a  \r\nb\n\n", "a\nb"},
		{"x", "x"},
		{"", ""},
		{"1 2 \n3\t\n", "1 2\n3"},
	}
	for _, c := range cases {
		if got := normalize(c.in); got != c.want {
			t.Errorf("normalize(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}

func TestTrimIsStorable(t *testing.T) {
	if got := trim("a\x00b\xff"); got != "ab" {
		t.Errorf("trim = %q", got)
	}
	if got := trim("a" + strings.Repeat("é", errorLimit)); !utf8.ValidString(got) {
		t.Error("trim must not cut a character in half")
	}
}

func TestClassify(t *testing.T) {
	cases := []struct {
		name     string
		res      result
		expected string
		want     string
	}{
		{"accepted", result{stdout: "1\n"}, "1", VerdictAccepted},
		{"trailing spaces ignored", result{stdout: "1  \n\n"}, "1\n", VerdictAccepted},
		{"wrong answer", result{stdout: "2\n"}, "1\n", VerdictWrongAnswer},
		{"time limit", result{timedOut: true}, "1", VerdictTimeLimit},
		{"memory limit", result{exit: 137}, "1", VerdictMemoryLimit},
		{"runtime error", result{exit: 1, stdout: "1"}, "1", VerdictRuntimeError},
	}
	for _, c := range cases {
		if got := classify(c.res, c.expected); got != c.want {
			t.Errorf("%s: classify = %s, want %s", c.name, got, c.want)
		}
	}
}

func TestLookup(t *testing.T) {
	for _, id := range []string{"c", "cpp", "java", "python", "javascript", "go", "rust"} {
		if _, ok := Lookup(id); !ok {
			t.Errorf("language %s is missing", id)
		}
	}
	if _, ok := Lookup("brainfuck"); ok {
		t.Error("unexpected language")
	}
	if len(List()) != 7 {
		t.Errorf("expected 7 languages, got %d", len(List()))
	}
}
