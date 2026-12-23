// Package turnstile asks Cloudflare whether a form was sent by a person.
package turnstile

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Client struct {
	SiteKey   string
	Secret    string
	VerifyURL string
	http      *http.Client
}

func New(siteKey, secret string) *Client {
	return &Client{
		SiteKey:   siteKey,
		Secret:    secret,
		VerifyURL: "https://challenges.cloudflare.com/turnstile/v0/siteverify",
		http:      &http.Client{Timeout: 10 * time.Second},
	}
}

func (c *Client) Enabled() bool { return c.SiteKey != "" && c.Secret != "" }

func (c *Client) Verify(ctx context.Context, token string) (bool, error) {
	if token == "" || len(token) > 2048 {
		return false, nil
	}
	form := url.Values{"secret": {c.Secret}, "response": {token}}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.VerifyURL, strings.NewReader(form.Encode()))
	if err != nil {
		return false, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := c.http.Do(req)
	if err != nil {
		return false, err
	}
	defer res.Body.Close()
	var body struct {
		Success bool     `json:"success"`
		Errors  []string `json:"error-codes"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&body); err != nil {
		return false, fmt.Errorf("turnstile answered %d: %w", res.StatusCode, err)
	}
	for _, code := range body.Errors {
		// These mean the site is set up wrongly, not that the visitor failed.
		if strings.Contains(code, "secret") || code == "internal-error" {
			return false, fmt.Errorf("turnstile: %s", code)
		}
	}
	return body.Success, nil
}
