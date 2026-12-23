package config

import (
	"errors"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Port          string
	DatabaseURL   string
	JWTSecret     string
	TokenTTL      time.Duration
	AllowedOrigin string
	RunDir        string
	MaxRuns       int
	CookieSecure  bool
	TrustProxy    bool
	RequireVerify bool
	AdminUsername string
	AdminEmail    string
	AdminPassword string
	SMTPHost      string
	SMTPPort      string
	SMTPUser      string
	SMTPPassword  string
	SMTPFrom      string

	GoogleClientID     string
	GoogleClientSecret string
	GoogleRedirectURL  string
	TurnstileSiteKey   string
	TurnstileSecretKey string
}

var placeholders = []string{"change-this", "change_me", "changeme", "replace-with", "your-secret", "example-secret", "your_db_password", "put_output_of", "put_a_long"}

func Load() (*Config, error) {
	loadDotEnv(".env")
	loadDotEnv("../.env")
	cfg := &Config{
		Port:          value("PORT", "8080"),
		DatabaseURL:   os.Getenv("DATABASE_URL"),
		JWTSecret:     os.Getenv("JWT_SECRET"),
		TokenTTL:      24 * time.Hour,
		AllowedOrigin: strings.ToLower(strings.TrimRight(value("ALLOWED_ORIGIN", "https://localhost"), "/")),
		RunDir:        value("RUN_DIR", "/tmp/codesphere-runs"),
		MaxRuns:       number("MAX_CONCURRENT_RUNS", 4),
		TrustProxy:    os.Getenv("TRUST_PROXY") == "true",
		RequireVerify: os.Getenv("REQUIRE_VERIFIED_EMAIL") == "true",
		AdminUsername: strings.TrimSpace(os.Getenv("ADMIN_USERNAME")),
		AdminEmail:    strings.TrimSpace(os.Getenv("ADMIN_EMAIL")),
		AdminPassword: os.Getenv("ADMIN_PASSWORD"),
		SMTPHost:      strings.TrimSpace(os.Getenv("SMTP_HOST")),
		SMTPPort:      value("SMTP_PORT", "587"),
		SMTPUser:      strings.TrimSpace(os.Getenv("SMTP_USER")),
		SMTPPassword:  os.Getenv("SMTP_PASSWORD"),
		SMTPFrom:      strings.TrimSpace(os.Getenv("SMTP_FROM")),

		GoogleClientID:     strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
		GoogleClientSecret: strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_SECRET")),
		GoogleRedirectURL:  strings.TrimSpace(os.Getenv("GOOGLE_REDIRECT_URL")),
		TurnstileSiteKey:   strings.TrimSpace(os.Getenv("TURNSTILE_SITE_KEY")),
		TurnstileSecretKey: strings.TrimSpace(os.Getenv("TURNSTILE_SECRET_KEY")),
	}
	if err := cfg.validate(); err != nil {
		return nil, err
	}
	return cfg, nil
}

func (c *Config) validate() error {
	if c.DatabaseURL == "" || isPlaceholder(c.DatabaseURL) {
		return errors.New("DATABASE_URL is missing or still uses a placeholder")
	}
	if len(c.JWTSecret) < 32 || isPlaceholder(c.JWTSecret) || strings.Count(c.JWTSecret, c.JWTSecret[:1]) == len(c.JWTSecret) {
		return errors.New("JWT_SECRET must be a random string of at least 32 characters")
	}
	origin, err := url.Parse(c.AllowedOrigin)
	if err != nil || origin.Host == "" || (origin.Scheme != "https" && origin.Scheme != "http") {
		return errors.New("ALLOWED_ORIGIN must be a full origin such as https://example.com")
	}
	local := origin.Hostname() == "localhost" || origin.Hostname() == "127.0.0.1"
	if origin.Scheme != "https" && !local {
		return errors.New("ALLOWED_ORIGIN must use https outside localhost")
	}
	c.CookieSecure = origin.Scheme == "https"
	if c.AdminPassword != "" && (len(c.AdminPassword) < 12 || isPlaceholder(c.AdminPassword)) {
		return errors.New("ADMIN_PASSWORD must be at least 12 characters and not a placeholder")
	}
	if c.SMTPHost != "" && c.SMTPFrom == "" {
		return errors.New("SMTP_FROM is required when SMTP_HOST is set")
	}
	if (c.GoogleClientID == "") != (c.GoogleClientSecret == "") {
		return errors.New("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together")
	}
	if c.GoogleRedirectURL == "" {
		c.GoogleRedirectURL = c.AllowedOrigin + "/api/auth/google/callback"
	}
	if (c.TurnstileSiteKey == "") != (c.TurnstileSecretKey == "") {
		return errors.New("TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY must be set together")
	}
	return nil
}

func isPlaceholder(v string) bool {
	lower := strings.ToLower(v)
	for _, p := range placeholders {
		if strings.Contains(lower, p) {
			return true
		}
	}
	return false
}

func value(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func number(key string, fallback int) int {
	n, err := strconv.Atoi(strings.TrimSpace(os.Getenv(key)))
	if err != nil || n < 1 {
		return fallback
	}
	return n
}

func loadDotEnv(path string) {
	data, err := os.ReadFile(path)
	if err != nil {
		return
	}
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, val, ok := strings.Cut(line, "=")
		key = strings.TrimSpace(key)
		if !ok || key == "" || os.Getenv(key) != "" {
			continue
		}
		_ = os.Setenv(key, strings.Trim(strings.TrimSpace(val), "\"'"))
	}
}
