package utils

import "testing"

func TestSlugify(t *testing.T) {
	cases := map[string]string{
		"Valid Parentheses!":  "valid-parentheses",
		"  Two   Sum  ":       "two-sum",
		"C++ and Java":        "c-and-java",
		"###":                 "item",
		"":                    "item",
		"Already-Slugged-123": "already-slugged-123",
	}
	for in, want := range cases {
		if got := Slugify(in); got != want {
			t.Errorf("Slugify(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestClean(t *testing.T) {
	cases := map[string]string{
		"a\x00b":        "ab",
		"line1\nline2":  "line1\nline2",
		"tab\there":     "tab\there",
		"bell\x07":      "bell",
		"valid unicode": "valid unicode",
	}
	for in, want := range cases {
		if got := Clean(in); got != want {
			t.Errorf("Clean(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestOffensive(t *testing.T) {
	for text, want := range map[string]bool{
		"What the FUCK is this": true, "you chutiya!": true, "asshole": true,
		"A classic assessment in Scunthorpe": false, "random grape, cockpit and Dickens": false, "": false,
	} {
		if Offensive(text) != want {
			t.Errorf("Offensive(%q) = %v, want %v", text, !want, want)
		}
	}
}
