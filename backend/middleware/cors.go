package middleware

import (
	"context"
	"net/http"
)

// SessionHeader carries a new session to the phone app, which has no cookies of this site.
const SessionHeader = "X-Session"

// appOrigins are the addresses that the pages inside the Android and the iPhone app have.
var appOrigins = map[string]bool{"https://localhost": true, "capacitor://localhost": true}

type appKey struct{}

// FromApp tells whether a request comes from the phone app. It logs in with a token instead of the cookie,
// and a website cannot pretend to be the app, because browsers set the Origin header themselves.
func FromApp(ctx context.Context) bool {
	app, _ := ctx.Value(appKey{}).(bool)
	return app
}

func CORS(origin string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			h := w.Header()
			h.Add("Vary", "Origin")
			from := r.Header.Get("Origin")
			app := appOrigins[from] && from != origin
			if from == origin || app {
				h.Set("Access-Control-Allow-Origin", from)
				h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
				h.Set("Access-Control-Allow-Headers", "Content-Type, X-Requested-With")
				h.Set("Access-Control-Max-Age", "600")
			}
			if app {
				h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Requested-With")
				h.Set("Access-Control-Expose-Headers", SessionHeader)
				r = r.WithContext(context.WithValue(r.Context(), appKey{}, true))
			} else if from == origin {
				h.Set("Access-Control-Allow-Credentials", "true")
			}
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
