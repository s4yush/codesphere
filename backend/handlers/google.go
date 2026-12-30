package handlers

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"codesphere/google"
	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5"
)

const (
	googleCookie = "cs_google"
	googlePath   = "/api/auth/google"
	googleTTL    = 10 * time.Minute
)

// googleFlow is what has to survive the round trip to Google. It travels in a signed cookie.
type googleFlow struct {
	State    string `json:"state"`
	Nonce    string `json:"nonce"`
	Verifier string `json:"verifier"`
	Next     string `json:"next"`
	// Account and Version are set when a logged in account connects Google in Settings.
	Account int64 `json:"account,omitempty"`
	Version int   `json:"version,omitempty"`
	// App is set when the sign-in was started in the phone app: the hash of a secret that only the app knows.
	App string `json:"app,omitempty"`
	jwt.RegisteredClaims
}

// appLink opens the phone app. appTicket is what it brings along: the app changes it into a session with
// its secret, so another app that catches the link can do nothing with it.
const (
	appLink      = "io.github.s4yush.codesphere://auth"
	appTicketTTL = 2 * time.Minute
)

var appSecretHash = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)

type appTicket struct {
	Account   int64  `json:"account"`
	Version   int    `json:"version"`
	Challenge string `json:"challenge"`
	jwt.RegisteredClaims
}

type appSessionRequest struct {
	Ticket string `json:"ticket"`
	Secret string `json:"secret"`
}

// refusal is a sign-in that Google allowed and CodeSphere did not. The page explains the reason.
type refusal string

func (r refusal) Error() string { return "google sign-in refused: " + string(r) }

const (
	refusedUnverified refusal = "unverified"
	refusedBlocked    refusal = "blocked"
	refusedPassword   refusal = "password"
	refusedInUse      refusal = "in-use"
	refusedExpired    refusal = "expired"
)

func randomToken() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// safePath keeps redirects after a sign-in on this site.
func safePath(p string) string {
	u, err := url.Parse(p)
	if err != nil || len(p) > 300 || u.IsAbs() || u.Host != "" ||
		!strings.HasPrefix(p, "/") || strings.HasPrefix(p, "//") || strings.ContainsAny(p, "\\\r\n") {
		return "/dashboard"
	}
	return p
}

func (h *Handler) googleCookie(value string, maxAge int) *http.Cookie {
	return &http.Cookie{
		Name:     googleCookie,
		Value:    value,
		Path:     googlePath,
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   h.Cfg.CookieSecure,
		// Google sends the visitor back from another site, which a Strict cookie would not survive.
		SameSite: http.SameSiteLaxMode,
	}
}

func (h *Handler) GoogleStart(w http.ResponseWriter, r *http.Request) {
	if !h.Google.Enabled() {
		utils.Error(w, http.StatusNotFound, "Google sign-in is not set up on this site")
		return
	}
	flow := googleFlow{
		State:            randomToken(),
		Nonce:            randomToken(),
		Verifier:         randomToken(),
		Next:             safePath(r.URL.Query().Get("next")),
		RegisteredClaims: jwt.RegisteredClaims{ExpiresAt: jwt.NewNumericDate(time.Now().Add(googleTTL))},
	}
	if app := r.URL.Query().Get("app"); app != "" {
		if !appSecretHash.MatchString(app) {
			utils.Error(w, http.StatusBadRequest, "invalid request")
			return
		}
		flow.App = app
	} else if r.URL.Query().Get("connect") == "1" {
		id, ok := middleware.IdentityFrom(r.Context())
		if !ok {
			http.Redirect(w, r, h.Cfg.AllowedOrigin+"/login", http.StatusFound)
			return
		}
		u, err := h.userByID(r.Context(), id.ID)
		if err != nil {
			serverError(w, err)
			return
		}
		flow.Account, flow.Version = u.ID, u.SessionVersion
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, flow).SignedString([]byte(h.Cfg.JWTSecret))
	if err != nil {
		serverError(w, err)
		return
	}
	http.SetCookie(w, h.googleCookie(signed, int(googleTTL.Seconds())))
	http.Redirect(w, r, h.Google.LoginURL(flow.State, flow.Nonce, flow.Verifier), http.StatusFound)
}

func (h *Handler) readGoogleFlow(r *http.Request) (googleFlow, bool) {
	var flow googleFlow
	cookie, err := r.Cookie(googleCookie)
	if err != nil {
		return flow, false
	}
	_, err = jwt.ParseWithClaims(cookie.Value, &flow, func(*jwt.Token) (any, error) {
		return []byte(h.Cfg.JWTSecret), nil
	}, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
	return flow, err == nil && flow.State != ""
}

func (h *Handler) GoogleCallback(w http.ResponseWriter, r *http.Request) {
	flow, ok := h.readGoogleFlow(r)
	http.SetCookie(w, h.googleCookie("", -1))
	to := func(path string) { http.Redirect(w, r, h.Cfg.AllowedOrigin+path, http.StatusFound) }
	page := "/login"
	if flow.App != "" {
		to = func(path string) {
			http.Redirect(w, r, appLink+"?"+url.Values{"path": {path}}.Encode(), http.StatusFound)
		}
	}
	if flow.Account != 0 {
		page = "/settings"
	}
	q := r.URL.Query()
	if !ok || subtle.ConstantTimeCompare([]byte(flow.State), []byte(q.Get("state"))) != 1 {
		to(page + "?google=" + string(refusedExpired))
		return
	}
	if q.Get("error") != "" {
		to(page + "?google=cancelled")
		return
	}
	profile, err := h.Google.Exchange(r.Context(), q.Get("code"), flow.Verifier, flow.Nonce)
	if err != nil {
		log.Printf("google: %v", err)
		to(page + "?google=unavailable")
		return
	}

	var reason refusal
	if flow.Account != 0 {
		err = h.connectGoogle(r.Context(), flow, profile)
		if err == nil {
			to("/settings?google=connected")
			return
		}
	} else {
		var u models.User
		var result googleResult
		u, result, err = h.googleUser(r.Context(), profile)
		if err == nil && flow.App != "" {
			var ticket string
			if ticket, err = h.signTicket(u, flow.App); err == nil {
				to = func(path string) {
					http.Redirect(w, r, appLink+"?"+url.Values{"path": {path}, "ticket": {ticket}}.Encode(), http.StatusFound)
				}
			}
		} else if err == nil {
			err = h.setSession(w, r, u)
		}
		if err == nil {
			switch result {
			case googleNew:
				to("/welcome?next=" + url.QueryEscape(flow.Next))
			case googleTookOver:
				to("/settings?google=claimed")
			default:
				to(flow.Next)
			}
			return
		}
	}
	if errors.As(err, &reason) {
		to(page + "?google=" + string(reason))
		return
	}
	log.Printf("google: %v", err)
	to(page + "?google=unavailable")
}

func (h *Handler) signTicket(u models.User, challenge string) (string, error) {
	return jwt.NewWithClaims(jwt.SigningMethodHS256, appTicket{
		Account: u.ID, Version: u.SessionVersion, Challenge: challenge,
		RegisteredClaims: jwt.RegisteredClaims{ExpiresAt: jwt.NewNumericDate(time.Now().Add(appTicketTTL))},
	}).SignedString([]byte(h.Cfg.JWTSecret))
}

// AppSession finishes a Google sign-in inside the phone app.
func (h *Handler) AppSession(w http.ResponseWriter, r *http.Request) {
	var in appSessionRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	var ticket appTicket
	_, err := jwt.ParseWithClaims(in.Ticket, &ticket, func(*jwt.Token) (any, error) {
		return []byte(h.Cfg.JWTSecret), nil
	}, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
	sum := sha256.Sum256([]byte(in.Secret))
	hash := base64.RawURLEncoding.EncodeToString(sum[:])
	if err != nil || !middleware.FromApp(r.Context()) || subtle.ConstantTimeCompare([]byte(hash), []byte(ticket.Challenge)) != 1 {
		utils.Error(w, http.StatusBadRequest, "the sign-in took too long, try again")
		return
	}
	if err := h.CheckSession(r.Context(), ticket.Account, ticket.Version); err != nil {
		utils.Error(w, http.StatusBadRequest, "the sign-in did not work, try again")
		return
	}
	u, err := h.userByID(r.Context(), ticket.Account)
	if err != nil {
		serverError(w, err)
		return
	}
	h.startSession(w, r, http.StatusOK, u)
}

type googleResult int

const (
	googleKnown googleResult = iota
	googleNew
	googleTookOver
)

// googleUser finds the account that belongs to a Google profile, or creates one.
func (h *Handler) googleUser(ctx context.Context, p google.Profile) (models.User, googleResult, error) {
	if !p.EmailVerified {
		return models.User{}, googleKnown, refusedUnverified
	}
	for attempt := 0; ; attempt++ {
		u, result, err := h.findOrCreateGoogleUser(ctx, p)
		// Two sign-ups at once, or a generated username that is taken: look again.
		if pgCode(err) == "23505" && attempt < 5 {
			continue
		}
		return u, result, err
	}
}

func (h *Handler) findOrCreateGoogleUser(ctx context.Context, p google.Profile) (models.User, googleResult, error) {
	u, err := scanUser(h.DB.QueryRow(ctx, `SELECT `+userColumns+` FROM users WHERE google_id = $1`, p.ID))
	if err == nil && u.Blocked {
		return u, googleKnown, refusedBlocked
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return u, googleKnown, err
	}

	u, err = scanUser(h.DB.QueryRow(ctx, `SELECT `+userColumns+` FROM users WHERE lower(email) = $1`, p.Email))
	if errors.Is(err, pgx.ErrNoRows) {
		u, err = scanUser(h.DB.QueryRow(ctx,
			`INSERT INTO users (username, email, password_hash, google_id, email_verified_at, needs_username)
			 VALUES ($1, $2, '', $3, now(), TRUE) RETURNING `+userColumns,
			"coder_"+randomToken()[:8], p.Email, p.ID))
		return u, googleNew, err
	}
	switch {
	case err != nil:
		return u, googleKnown, err
	case u.Blocked:
		return u, googleKnown, refusedBlocked
	case u.GoogleConnected:
		return u, googleKnown, refusedInUse
	case !p.OwnsEmail:
		return u, googleKnown, refusedPassword
	case u.EmailVerified:
		u, err = scanUser(h.DB.QueryRow(ctx,
			`UPDATE users SET google_id = $2 WHERE id = $1 AND google_id IS NULL RETURNING `+userColumns, u.ID, p.ID))
		return u, googleKnown, err
	}
	// Nobody ever confirmed this address, so whoever registered it may not be its owner.
	// The owner has now proved it is theirs: the old password and sessions stop working.
	u, err = scanUser(h.DB.QueryRow(ctx,
		`UPDATE users SET google_id = $2, password_hash = '', email_verified_at = now(), session_version = session_version + 1
		 WHERE id = $1 AND google_id IS NULL RETURNING `+userColumns, u.ID, p.ID))
	return u, googleTookOver, err
}

func (h *Handler) connectGoogle(ctx context.Context, flow googleFlow, p google.Profile) error {
	tag, err := h.DB.Exec(ctx,
		`UPDATE users SET google_id = $3,
		        email_verified_at = CASE WHEN $5 AND lower(email) = $4 THEN COALESCE(email_verified_at, now()) ELSE email_verified_at END
		 WHERE id = $1 AND session_version = $2 AND NOT is_blocked`,
		flow.Account, flow.Version, p.ID, p.Email, p.EmailVerified)
	if pgCode(err) == "23505" {
		return refusedInUse
	}
	if err == nil && tag.RowsAffected() == 0 {
		return refusedExpired
	}
	return err
}

func (h *Handler) DisconnectGoogle(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	u, err := scanUser(h.DB.QueryRow(r.Context(),
		`UPDATE users SET google_id = NULL WHERE id = $1 AND password_hash <> '' RETURNING `+userColumns, id.ID))
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusBadRequest, "set a password first, or you could not log in again")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, u)
}
