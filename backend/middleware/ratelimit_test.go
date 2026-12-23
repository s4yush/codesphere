package middleware

import (
	"testing"
	"time"
)

func TestLimiter(t *testing.T) {
	l := NewLimiter(2, time.Minute)
	if !l.Allow("a") || !l.Allow("a") {
		t.Fatal("first two requests must pass")
	}
	if l.Allow("a") {
		t.Fatal("third request must be blocked")
	}
	if !l.Allow("b") {
		t.Fatal("other keys are independent")
	}
	l.Reset("a")
	if !l.Allow("a") {
		t.Fatal("reset must clear the counter")
	}
}

func TestLimiterWindow(t *testing.T) {
	l := NewLimiter(1, 20*time.Millisecond)
	if !l.Allow("k") {
		t.Fatal("first request must pass")
	}
	if l.Allow("k") {
		t.Fatal("second request must be blocked")
	}
	time.Sleep(40 * time.Millisecond)
	if !l.Allow("k") {
		t.Fatal("request must pass after the window")
	}
}
