// Package google signs people in with their Google account, using the
// OpenID Connect authorization code flow with PKCE.
package google

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

type Client struct {
	ID          string
	Secret      string
	RedirectURL string
	AuthURL     string
	TokenURL    string
	http        *http.Client
}

type Profile struct {
	ID            string
	Email         string
	EmailVerified bool
	// OwnsEmail is true when Google itself runs the mailbox (Gmail or Google Workspace).
	// For other addresses the mailbox may have changed hands since Google checked it.
	OwnsEmail bool
}

func New(id, secret, redirectURL string) *Client {
	return &Client{
		ID:          id,
		Secret:      secret,
		RedirectURL: redirectURL,
		AuthURL:     "https://accounts.google.com/o/oauth2/v2/auth",
		TokenURL:    "https://oauth2.googleapis.com/token",
		http:        &http.Client{Timeout: 10 * time.Second},
	}
}

func (c *Client) Enabled() bool { return c.ID != "" && c.Secret != "" }

func (c *Client) LoginURL(state, nonce, verifier string) string {
	challenge := sha256.Sum256([]byte(verifier))
	return c.AuthURL + "?" + url.Values{
		"client_id":             {c.ID},
		"redirect_uri":          {c.RedirectURL},
		"response_type":         {"code"},
		"scope":                 {"openid email"},
		"state":                 {state},
		"nonce":                 {nonce},
		"code_challenge":        {base64.RawURLEncoding.EncodeToString(challenge[:])},
		"code_challenge_method": {"S256"},
		"prompt":                {"select_account"},
	}.Encode()
}

type idClaims struct {
	Nonce         string `json:"nonce"`
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
	Domain        string `json:"hd"`
	jwt.RegisteredClaims
}

// Exchange swaps the code from the callback for the person's profile.
func (c *Client) Exchange(ctx context.Context, code, verifier, nonce string) (Profile, error) {
	form := url.Values{
		"grant_type":    {"authorization_code"},
		"code":          {code},
		"client_id":     {c.ID},
		"client_secret": {c.Secret},
		"redirect_uri":  {c.RedirectURL},
		"code_verifier": {verifier},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.TokenURL, strings.NewReader(form.Encode()))
	if err != nil {
		return Profile{}, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := c.http.Do(req)
	if err != nil {
		return Profile{}, err
	}
	defer res.Body.Close()
	var body struct {
		IDToken string `json:"id_token"`
		Error   string `json:"error"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&body); err != nil {
		return Profile{}, fmt.Errorf("google answered %d: %w", res.StatusCode, err)
	}
	if res.StatusCode != http.StatusOK || body.IDToken == "" {
		return Profile{}, fmt.Errorf("google answered %d: %s", res.StatusCode, body.Error)
	}
	return c.profile(body.IDToken, nonce)
}

// The token came straight from Google over HTTPS, so its signature adds nothing
// (OpenID Connect Core 3.1.3.7). What it says still has to be checked.
func (c *Client) profile(idToken, nonce string) (Profile, error) {
	var claims idClaims
	if _, _, err := jwt.NewParser().ParseUnverified(idToken, &claims); err != nil {
		return Profile{}, err
	}
	validator := jwt.NewValidator(jwt.WithAudience(c.ID), jwt.WithExpirationRequired(), jwt.WithLeeway(time.Minute))
	if err := validator.Validate(claims); err != nil {
		return Profile{}, err
	}
	if claims.Issuer != "https://accounts.google.com" && claims.Issuer != "accounts.google.com" {
		return Profile{}, errors.New("unexpected token issuer")
	}
	if nonce == "" || claims.Nonce != nonce {
		return Profile{}, errors.New("token belongs to another sign-in")
	}
	if claims.Subject == "" || claims.Email == "" {
		return Profile{}, errors.New("token has no account or email")
	}
	email := strings.ToLower(claims.Email)
	return Profile{
		ID:            claims.Subject,
		Email:         email,
		EmailVerified: claims.EmailVerified,
		OwnsEmail:     claims.EmailVerified && (claims.Domain != "" || strings.HasSuffix(email, "@gmail.com")),
	}, nil
}
