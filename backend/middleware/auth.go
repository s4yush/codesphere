package middleware

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"codesphere/utils"

	"github.com/golang-jwt/jwt/v5"
)

const SessionCookie = "cs_session"

type Identity struct {
	ID   int64
	Role string
}

type AdminCheck func(ctx context.Context, id int64) (bool, error)

var (
	ErrSessionEnded = errors.New("your session has ended, log in again")
	ErrBlocked      = errors.New("this account is disabled")
)

// SessionCheck returns nil while a signed session may be used.
type SessionCheck func(ctx context.Context, id int64, version int) error

type ctxKey struct{}

type claims struct {
	Role    string `json:"role"`
	Version int    `json:"ver"`
	jwt.RegisteredClaims
}

func Sign(secret []byte, id int64, role string, version int, ttl time.Duration) (string, error) {
	now := time.Now()
	c := claims{
		Role:    role,
		Version: version,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   strconv.FormatInt(id, 10),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString(secret)
}

func SetSession(w http.ResponseWriter, token string, ttl time.Duration, secure bool) {
	http.SetCookie(w, &http.Cookie{
		Name:     SessionCookie,
		Value:    token,
		Path:     "/api",
		MaxAge:   int(ttl.Seconds()),
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteStrictMode,
	})
}

func ClearSession(w http.ResponseWriter, secure bool) {
	http.SetCookie(w, &http.Cookie{
		Name:     SessionCookie,
		Value:    "",
		Path:     "/api",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteStrictMode,
	})
}

func parse(secret []byte, r *http.Request) (Identity, int, bool) {
	var raw string
	if FromApp(r.Context()) {
		raw = strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	} else if cookie, err := r.Cookie(SessionCookie); err == nil {
		raw = cookie.Value
	}
	if raw == "" {
		return Identity{}, 0, false
	}
	var c claims
	token, err := jwt.ParseWithClaims(raw, &c, func(*jwt.Token) (any, error) {
		return secret, nil
	}, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
	if err != nil || !token.Valid {
		return Identity{}, 0, false
	}
	id, err := strconv.ParseInt(c.Subject, 10, 64)
	if err != nil {
		return Identity{}, 0, false
	}
	return Identity{ID: id, Role: c.Role}, c.Version, true
}

func Auth(secret []byte, check SessionCheck) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			id, version, ok := parse(secret, r)
			if !ok {
				utils.Error(w, http.StatusUnauthorized, "authentication required")
				return
			}
			switch err := check(r.Context(), id.ID, version); {
			case err == nil:
				next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, id)))
			case errors.Is(err, ErrSessionEnded):
				utils.Error(w, http.StatusUnauthorized, err.Error())
			case errors.Is(err, ErrBlocked):
				utils.Error(w, http.StatusForbidden, err.Error())
			default:
				log.Printf("session: %v", err)
				utils.Error(w, http.StatusInternalServerError, "internal server error")
			}
		})
	}
}

func OptionalAuth(secret []byte, check SessionCheck) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if id, version, ok := parse(secret, r); ok && check(r.Context(), id.ID, version) == nil {
				r = r.WithContext(context.WithValue(r.Context(), ctxKey{}, id))
			}
			next.ServeHTTP(w, r)
		})
	}
}

func RequireAdmin(check AdminCheck) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			id, ok := IdentityFrom(r.Context())
			if !ok {
				utils.Error(w, http.StatusUnauthorized, "authentication required")
				return
			}
			admin, err := check(r.Context(), id.ID)
			if err != nil {
				utils.Error(w, http.StatusInternalServerError, "internal server error")
				return
			}
			if !admin {
				utils.Error(w, http.StatusForbidden, "admin access required")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func IdentityFrom(ctx context.Context) (Identity, bool) {
	id, ok := ctx.Value(ctxKey{}).(Identity)
	return id, ok
}
