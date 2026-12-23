package config

import "testing"

func valid() *Config {
	return &Config{
		DatabaseURL:   "postgres://user:s3cretvalue@db:5432/app?sslmode=disable",
		JWTSecret:     "abcdefghijklmnopqrstuvwxyz012345",
		AllowedOrigin: "https://www.example.org",
	}
}

func TestValidateAccepts(t *testing.T) {
	c := valid()
	if err := c.validate(); err != nil {
		t.Fatalf("valid config rejected: %v", err)
	}
	if !c.CookieSecure {
		t.Error("https origin must enable secure cookies")
	}
	if c.GoogleRedirectURL != "https://www.example.org/api/auth/google/callback" {
		t.Errorf("unexpected Google redirect address %q", c.GoogleRedirectURL)
	}
}

func TestValidateRejects(t *testing.T) {
	cases := map[string]func(*Config){
		"short secret":       func(c *Config) { c.JWTSecret = "short" },
		"placeholder secret": func(c *Config) { c.JWTSecret = "CHANGE_ME_generate_a_random_value_here" },
		"sample secret":      func(c *Config) { c.JWTSecret = "PUT_OUTPUT_OF_openssl_rand_hex_32_HERE" },
		"repeated secret":    func(c *Config) { c.JWTSecret = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" },
		"missing database":   func(c *Config) { c.DatabaseURL = "" },
		"placeholder db":     func(c *Config) { c.DatabaseURL = "postgres://u:CHANGE_ME_password@db/app" },
		"http origin":        func(c *Config) { c.AllowedOrigin = "http://www.example.org" },
		"weak admin":         func(c *Config) { c.AdminPassword = "short" },
		"smtp without from":  func(c *Config) { c.SMTPHost = "smtp.example.org" },
		"half of google":     func(c *Config) { c.GoogleClientID = "id" },
		"half of turnstile":  func(c *Config) { c.TurnstileSecretKey = "secret" },
	}
	for name, mutate := range cases {
		c := valid()
		mutate(c)
		if err := c.validate(); err == nil {
			t.Errorf("%s: expected an error", name)
		}
	}
}

func TestLocalhostHTTPAllowed(t *testing.T) {
	c := valid()
	c.AllowedOrigin = "http://localhost:3000"
	if err := c.validate(); err != nil {
		t.Fatalf("localhost over http must be allowed: %v", err)
	}
	if c.CookieSecure {
		t.Error("http origin must not force secure cookies")
	}
}
