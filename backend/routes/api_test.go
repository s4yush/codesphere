package routes

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"codesphere/config"
	"codesphere/database"
	"codesphere/executor"
	"codesphere/handlers"
	"codesphere/mailer"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// These tests send real requests to the whole API with a real database behind it.
// They need TEST_DATABASE_URL, a PostgreSQL user that may create databases:
//
//	TEST_DATABASE_URL='postgres://postgres:secret@localhost:5432/postgres?sslmode=disable' go test ./routes/

const (
	testOrigin = "http://localhost:3000"
	testSecret = "abcdefghijklmnopqrstuvwxyz012345"
	password   = "correct-horse-9"
)

type site struct {
	t       *testing.T
	db      *pgxpool.Pool
	url     string
	google  *fakeGoogle
	clients int
}

func newSite(t *testing.T, change func(*config.Config, *handlers.Handler)) *site {
	t.Helper()
	base := os.Getenv("TEST_DATABASE_URL")
	if base == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	admin, err := database.Connect(ctx, base)
	if err != nil {
		t.Fatal(err)
	}
	name := fmt.Sprintf("codesphere_test_%d", time.Now().UnixNano())
	if _, err := admin.Exec(ctx, "CREATE DATABASE "+name); err != nil {
		t.Fatal(err)
	}
	at, err := url.Parse(base)
	if err != nil {
		t.Fatal(err)
	}
	at.Path = "/" + name
	db, err := database.Connect(ctx, at.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Close()
		if _, err := admin.Exec(ctx, "DROP DATABASE "+name+" WITH (FORCE)"); err != nil {
			t.Error(err)
		}
		admin.Close()
	})
	if err := database.Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	if err := database.SeedAdmin(ctx, db, "admin", "admin@example.com", password); err != nil {
		t.Fatal(err)
	}

	s := &site{t: t, db: db, google: newFakeGoogle(t)}
	cfg := &config.Config{
		JWTSecret: testSecret, TokenTTL: time.Hour, AllowedOrigin: testOrigin, TrustProxy: true,
		GoogleClientID: "test-client", GoogleClientSecret: "test-secret",
		GoogleRedirectURL: testOrigin + "/api/auth/google/callback",
	}
	h := handlers.New(db, cfg, executor.New(t.TempDir(), 1), mailer.New(cfg))
	h.Google.AuthURL, h.Google.TokenURL = s.google.server.URL+"/auth", s.google.server.URL+"/token"
	if change != nil {
		change(cfg, h)
	}
	server := httptest.NewServer(New(h, cfg))
	t.Cleanup(server.Close)
	s.url = server.URL
	return s
}

func (s *site) exec(sql string, args ...any) {
	s.t.Helper()
	if _, err := s.db.Exec(context.Background(), sql, args...); err != nil {
		s.t.Fatal(err)
	}
}

type data = map[string]any

// client is one browser: it has its own cookies and its own address.
type client struct {
	s    *site
	ip   string
	http *http.Client
	// app and token are set for the phone app, which sends its session itself.
	app   bool
	token string
}

func (s *site) browser() *client {
	s.clients++
	jar, _ := cookiejar.New(nil)
	return &client{s: s, ip: fmt.Sprintf("10.0.0.%d", s.clients), http: &http.Client{
		Jar:           jar,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}
}

func (c *client) send(method, path string, body any) (*http.Response, []byte) {
	c.s.t.Helper()
	var reader io.Reader
	if body != nil {
		encoded, err := json.Marshal(body)
		if err != nil {
			c.s.t.Fatal(err)
		}
		reader = bytes.NewReader(encoded)
	}
	req, err := http.NewRequest(method, c.s.url+"/api"+path, reader)
	if err != nil {
		c.s.t.Fatal(err)
	}
	req.Header.Set("X-Requested-With", "CodeSphere")
	req.Header.Set("X-Forwarded-For", c.ip)
	if c.app {
		req.Header.Set("Origin", "https://localhost")
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	res, err := c.http.Do(req)
	if err != nil {
		c.s.t.Fatal(err)
	}
	if token := res.Header.Get("X-Session"); token != "" {
		c.token = token
	}
	defer res.Body.Close()
	text, err := io.ReadAll(res.Body)
	if err != nil {
		c.s.t.Fatal(err)
	}
	return res, text
}

// call checks the status of the answer and returns its JSON.
func (c *client) call(want int, method, path string, body any) data {
	c.s.t.Helper()
	res, text := c.send(method, path, body)
	if res.StatusCode != want {
		c.s.t.Fatalf("%s %s: status %d, want %d: %s", method, path, res.StatusCode, want, text)
	}
	var out data
	if len(text) > 0 && text[0] == '{' {
		if err := json.Unmarshal(text, &out); err != nil {
			c.s.t.Fatal(err)
		}
	}
	return out
}

func (c *client) list(path string) []data {
	c.s.t.Helper()
	res, text := c.send("GET", path, nil)
	var out []data
	if err := json.Unmarshal(text, &out); err != nil || res.StatusCode != http.StatusOK {
		c.s.t.Fatalf("GET %s: %d %s", path, res.StatusCode, text)
	}
	return out
}

func (c *client) login(want int, name, pass string) *client {
	c.s.t.Helper()
	c.call(want, "POST", "/auth/login", data{"identifier": name, "password": pass})
	return c
}

func (s *site) register(name string) *client {
	s.t.Helper()
	c := s.browser()
	c.call(201, "POST", "/auth/register", data{
		"username": name, "email": name + "@gmail.com", "password": password, "startedAt": time.Now().Add(-5 * time.Second).UnixMilli(),
	})
	return c
}

func (s *site) expect(what string, got, want any) {
	s.t.Helper()
	if fmt.Sprint(got) != fmt.Sprint(want) {
		s.t.Errorf("%s: got %v, want %v", what, got, want)
	}
}

func each(items any, key string) []string {
	out := []string{}
	for _, item := range items.([]any) {
		out = append(out, fmt.Sprint(item.(map[string]any)[key]))
	}
	return out
}

func TestPasswordAndSessions(t *testing.T) {
	s := newSite(t, nil)
	first := s.register("ann")
	s.expect("new account has a password", first.call(200, "GET", "/auth/me", nil)["hasPassword"], true)
	second := s.browser().login(200, "ANN", password)

	first.call(400, "PUT", "/auth/password", data{"current": "wrong-password", "password": "another-horse-10"})
	first.call(400, "PUT", "/auth/password", data{"current": password, "password": "short"})
	first.call(400, "PUT", "/auth/password", data{"current": password, "password": password})
	second.call(200, "GET", "/auth/me", nil)
	first.call(200, "PUT", "/auth/password", data{"current": password, "password": "another-horse-10"})
	first.call(200, "GET", "/auth/me", nil)
	second.call(401, "GET", "/auth/me", nil)
	second.login(401, "ann", password)
	second.login(200, "ann", "another-horse-10")

	second.call(200, "POST", "/auth/end-other-sessions", nil)
	second.call(200, "GET", "/dashboard", nil)
	first.call(401, "GET", "/dashboard", nil)

	for i := 0; i < 5; i++ {
		second.call(400, "PUT", "/auth/password", data{"current": "wrong-password", "password": "another-horse-11"})
	}
	second.call(429, "PUT", "/auth/password", data{"current": "another-horse-10", "password": "another-horse-11"})

	s.exec(`UPDATE users SET is_blocked = TRUE WHERE username = 'ann'`)
	second.call(403, "GET", "/dashboard", nil)
}

// Sessions from before session versions existed must keep working after an update.
func TestOlderSessionStillWorks(t *testing.T) {
	s := newSite(t, nil)
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub": "1", "role": "admin", "iat": time.Now().Unix(), "exp": time.Now().Add(time.Hour).Unix(),
	}).SignedString([]byte(testSecret))
	if err != nil {
		t.Fatal(err)
	}
	c := s.browser()
	at, _ := url.Parse(s.url + "/api/")
	c.http.Jar.SetCookies(at, []*http.Cookie{{Name: "cs_session", Value: token, Path: "/api"}})
	s.expect("user", c.call(200, "GET", "/auth/me", nil)["username"], "admin")
}

func TestChangeUsername(t *testing.T) {
	s := newSite(t, nil)
	c := s.register("ann")
	s.register("bob")
	c.call(400, "PUT", "/auth/username", data{"username": "no spaces"})
	c.call(409, "PUT", "/auth/username", data{"username": "BOB"})
	s.expect("new name", c.call(200, "PUT", "/auth/username", data{"username": "ann_2"})["username"], "ann_2")
	s.browser().login(200, "ann_2", password)
	s.browser().login(401, "ann", password)
}

func TestHumanCheck(t *testing.T) {
	answer := `{"success":true}`
	cloudflare := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.FormValue("secret") != "turnstile-secret" || r.FormValue("response") != "token" {
			t.Errorf("unexpected form %v", r.Form)
		}
		fmt.Fprint(w, answer)
	}))
	defer cloudflare.Close()
	s := newSite(t, func(_ *config.Config, h *handlers.Handler) {
		h.Turnstile.SiteKey, h.Turnstile.Secret, h.Turnstile.VerifyURL = "site-key", "turnstile-secret", cloudflare.URL
	})
	form := func(name, token string) data {
		return data{"username": name, "email": name + "@example.org", "password": password, "humanCheck": token, "startedAt": time.Now().Add(-5 * time.Second).UnixMilli()}
	}
	c := s.browser()
	s.expect("site key", c.call(200, "GET", "/auth/options", nil)["turnstile"], "site-key")
	c.call(400, "POST", "/auth/register", form("ann", ""))
	answer = `{"success":false,"error-codes":["timeout-or-duplicate"]}`
	c.call(400, "POST", "/auth/register", form("ann", "token"))
	answer = `{"success":false,"error-codes":["invalid-input-secret"]}`
	c.call(503, "POST", "/auth/register", form("ann", "token"))
	answer = `{"success":true}`
	c.call(201, "POST", "/auth/register", form("ann", "token"))
}

// fakeGoogle hands out tokens the way Google does. person is who presses "Continue".
type fakeGoogle struct {
	server     *httptest.Server
	person     jwt.MapClaims
	challenges map[string]string
}

func newFakeGoogle(t *testing.T) *fakeGoogle {
	g := &fakeGoogle{challenges: map[string]string{}}
	g.server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		challenge := sha256.Sum256([]byte(r.FormValue("code_verifier")))
		if r.URL.Path != "/token" || r.FormValue("client_secret") != "test-secret" ||
			r.FormValue("redirect_uri") != testOrigin+"/api/auth/google/callback" ||
			g.challenges[r.FormValue("code")] != base64.RawURLEncoding.EncodeToString(challenge[:]) {
			w.WriteHeader(http.StatusBadRequest)
			fmt.Fprint(w, `{"error":"invalid_grant"}`)
			return
		}
		token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, g.person).SignedString([]byte("signed by google"))
		if err != nil {
			t.Error(err)
		}
		_ = json.NewEncoder(w).Encode(data{"id_token": token})
	}))
	t.Cleanup(g.server.Close)
	return g
}

// throughGoogle presses the button, picks an account and returns the page the visitor ends up on.
func (c *client) throughGoogle(start string, person jwt.MapClaims) string {
	c.s.t.Helper()
	res, _ := c.send("GET", "/auth/google/start"+start, nil)
	at, err := url.Parse(res.Header.Get("Location"))
	if err != nil || res.StatusCode != http.StatusFound {
		c.s.t.Fatalf("start: %d %v", res.StatusCode, err)
	}
	if at.Path != "/auth" {
		return strings.TrimPrefix(at.String(), testOrigin)
	}
	q := at.Query()
	c.s.expect("scope", q.Get("scope"), "openid email")
	c.s.expect("client", q.Get("client_id"), "test-client")
	claims := jwt.MapClaims{
		"iss": "https://accounts.google.com", "aud": "test-client", "nonce": q.Get("nonce"),
		"exp": time.Now().Add(time.Hour).Unix(), "email_verified": true,
	}
	for key, value := range person {
		claims[key] = value
	}
	c.s.google.person = claims
	c.s.google.challenges["code"] = q.Get("code_challenge")
	return c.fromGoogle(url.Values{"code": {"code"}, "state": {q.Get("state")}})
}

func (c *client) fromGoogle(q url.Values) string {
	c.s.t.Helper()
	res, text := c.send("GET", "/auth/google/callback?"+q.Encode(), nil)
	if res.StatusCode != http.StatusFound {
		c.s.t.Fatalf("callback: %d %s", res.StatusCode, text)
	}
	to := res.Header.Get("Location")
	if !strings.HasPrefix(to, testOrigin+"/") && !strings.HasPrefix(to, "io.github.s4yush.codesphere://auth?") {
		c.s.t.Fatalf("callback leaves the site: %s", to)
	}
	return strings.TrimPrefix(to, testOrigin)
}

func TestGoogleSignUpAndLogin(t *testing.T) {
	s := newSite(t, nil)
	ann := jwt.MapClaims{"sub": "g-ann", "email": "Ann@Gmail.com"}
	c := s.browser()
	s.expect("offered", c.call(200, "GET", "/auth/options", nil)["google"], true)
	s.expect("first visit", c.throughGoogle("?next=%2Fproblems%3Ftag%3Dstack", ann), "/welcome?next=%2Fproblems%3Ftag%3Dstack")
	me := c.call(200, "GET", "/auth/me", nil)
	s.expect("email", me["email"], "ann@gmail.com")
	s.expect("email verified", me["emailVerified"], true)
	s.expect("password", me["hasPassword"], false)
	s.expect("connected", me["googleConnected"], true)
	if name := fmt.Sprint(me["username"]); strings.Contains(name, "ann") || !strings.HasPrefix(name, "coder_") {
		t.Errorf("the first username must not give away the email address, got %q", name)
	}

	s.expect("has to choose a name", me["needsUsername"], true)
	c.call(409, "PUT", "/auth/username", data{"username": "Admin"})
	me = c.call(200, "PUT", "/auth/username", data{"username": "ann_codes"})
	s.expect("chosen name", me["username"], "ann_codes")
	s.expect("name is settled", me["needsUsername"], false)

	again := s.browser()
	s.expect("second visit", again.throughGoogle("?next=%2Fproblems%3Ftag%3Dstack", ann), "/problems?tag=stack")
	s.expect("same account", again.call(200, "GET", "/auth/me", nil)["id"], me["id"])
	s.expect("other sites are not a next page", again.throughGoogle("?next=%2F%2Fevil.example", ann), "/dashboard")

	again.login(401, "ann@gmail.com", "")
	again.call(400, "DELETE", "/auth/google", nil)
	again.call(200, "PUT", "/auth/password", data{"current": "", "password": password})
	s.browser().login(200, "ann@gmail.com", password)
	s.expect("disconnected", again.call(200, "DELETE", "/auth/google", nil)["googleConnected"], false)

	s.exec(`UPDATE users SET is_blocked = TRUE, google_id = 'g-ann' WHERE email = 'ann@gmail.com'`)
	s.expect("blocked", s.browser().throughGoogle("", ann), "/login?google=blocked")
}

func TestGoogleRefusesBadAnswers(t *testing.T) {
	s := newSite(t, nil)
	c := s.browser()
	s.expect("no cookie", c.fromGoogle(url.Values{"code": {"code"}, "state": {"x"}}), "/login?google=expired")
	for name, change := range map[string]jwt.MapClaims{
		"unavailable": {"nonce": "someone else's"},
		"unverified":  {"email_verified": false},
	} {
		person := jwt.MapClaims{"sub": "g-1", "email": "one@gmail.com"}
		for key, value := range change {
			person[key] = value
		}
		s.expect(name, c.throughGoogle("", person), "/login?google="+name)
	}
	for name, change := range map[string]jwt.MapClaims{
		"other app":    {"aud": "another-client"},
		"other issuer": {"iss": "https://evil.example"},
		"too old":      {"exp": time.Now().Add(-time.Hour).Unix()},
		"no account":   {"sub": ""},
	} {
		person := jwt.MapClaims{"sub": "g-1", "email": "one@gmail.com"}
		for key, value := range change {
			person[key] = value
		}
		s.expect(name, c.throughGoogle("", person), "/login?google=unavailable")
	}
	c.throughGoogle("", jwt.MapClaims{"sub": "g-1", "email": "one@gmail.com", "aud": "another-client"})
	c.send("GET", "/auth/google/start", nil)
	s.expect("wrong state", c.fromGoogle(url.Values{"code": {"code"}, "state": {"guess"}}), "/login?google=expired")
	c.call(401, "GET", "/auth/me", nil)
}

func TestGoogleMeetsExistingAccount(t *testing.T) {
	s := newSite(t, nil)

	// Nobody confirmed ann@gmail.com, so a stranger may have registered it. The real owner takes it over.
	stranger := s.register("ann")
	owner := s.browser()
	s.expect("unconfirmed", owner.throughGoogle("", jwt.MapClaims{"sub": "g-ann", "email": "ann@gmail.com"}), "/settings?google=claimed")
	s.expect("same account", owner.call(200, "GET", "/auth/me", nil)["username"], "ann")
	stranger.call(401, "GET", "/auth/me", nil)
	stranger.login(401, "ann", password)
	s.expect("second Google account", s.browser().throughGoogle("", jwt.MapClaims{"sub": "g-other", "email": "ann@gmail.com"}), "/login?google=in-use")

	bob := s.register("bob")
	s.exec(`UPDATE users SET email_verified_at = now() WHERE username = 'bob'`)
	s.expect("confirmed", s.browser().throughGoogle("", jwt.MapClaims{"sub": "g-bob", "email": "bob@gmail.com"}), "/dashboard")
	bob.call(200, "GET", "/auth/me", nil)
	s.browser().login(200, "bob", password)

	s.register("cat")
	s.exec(`UPDATE users SET email = 'cat@example.org' WHERE username = 'cat'`)
	elsewhere := jwt.MapClaims{"sub": "g-cat", "email": "cat@example.org"}
	s.expect("mailbox is not Google's", s.browser().throughGoogle("", elsewhere), "/login?google=password")
	elsewhere["hd"] = "example.org"
	s.expect("Workspace mailbox", s.browser().throughGoogle("", elsewhere), "/settings?google=claimed")
}

func TestConnectGoogleInSettings(t *testing.T) {
	s := newSite(t, nil)
	s.expect("needs a login", s.browser().throughGoogle("?connect=1", nil), "/login")
	ann, bob := s.register("ann"), s.register("bob")
	private := jwt.MapClaims{"sub": "g-1", "email": "private@gmail.com"}
	s.expect("connect", ann.throughGoogle("?connect=1", private), "/settings?google=connected")
	s.expect("connected", ann.call(200, "GET", "/auth/me", nil)["googleConnected"], true)
	s.expect("used by ann", bob.throughGoogle("?connect=1", private), "/settings?google=in-use")
	s.expect("login", s.browser().throughGoogle("", private), "/dashboard")
}

func TestDiscuss(t *testing.T) {
	s := newSite(t, nil)
	s.browser().call(401, "GET", "/threads", nil)
	ann, bob, admin := s.register("ann"), s.register("bob"), s.browser().login(200, "admin", password)

	post := data{"title": "How do I reverse it?", "body": "My code:\n```\nprint(s[::-1])\n```", "topic": "help", "problem": "reverse-a-string"}
	for key, bad := range map[string]string{"title": "Hey", "body": "  \n ", "topic": "spam", "problem": "no-such-problem"} {
		wrong := data{"title": post["title"], "body": post["body"], "topic": post["topic"], "problem": post["problem"]}
		wrong[key] = bad
		ann.call(400, "POST", "/threads", wrong)
	}
	thread := ann.call(201, "POST", "/threads", post)
	path := fmt.Sprintf("/threads/%v", thread["id"])
	s.expect("author", thread["author"].(map[string]any)["username"], "ann")
	s.expect("problem", thread["problem"].(map[string]any)["title"], "Reverse a String")
	bob.call(201, "POST", "/threads", data{"title": "Hello everyone", "body": "First post", "topic": "general"})

	titles := func(query string) []string {
		return each(bob.call(200, "GET", "/threads"+query, nil)["threads"], "title")
	}
	s.expect("newest first", titles(""), "[Hello everyone How do I reverse it?]")
	s.expect("by topic", titles("?topic=help"), "[How do I reverse it?]")
	s.expect("by problem", titles("?problem=reverse-a-string"), "[How do I reverse it?]")
	s.expect("search in the text", titles("?q=PRINT"), "[How do I reverse it?]")
	s.expect("mine", titles("?mine=1"), "[Hello everyone]")
	s.expect("beyond the last page", titles("?page=9"), "[]")
	s.expect("count on the problem", ann.call(200, "GET", "/problems/reverse-a-string", nil)["discussions"], 1)

	s.expect("vote", bob.call(200, "PUT", path+"/vote", nil)["votes"], 1)
	s.expect("vote twice", bob.call(200, "PUT", path+"/vote", nil)["votes"], 1)
	s.expect("top", titles("?sort=top"), "[How do I reverse it? Hello everyone]")
	s.expect("take the vote back", bob.call(200, "DELETE", path+"/vote", nil)["votes"], 0)

	bob.call(404, "PUT", path, post)
	bob.call(404, "DELETE", path, nil)
	post["title"] = "How do I reverse a string?"
	s.expect("edited", ann.call(200, "PUT", path, post)["title"], post["title"])

	comments := func(t data) []any { return t["comments"].([]any) }
	first := comments(bob.call(201, "POST", path+"/comments", data{"body": "Try two pointers"}))[0].(map[string]any)
	reply := comments(ann.call(201, "POST", path+"/comments", data{"body": "Thanks", "parentId": first["id"]}))[1].(map[string]any)
	s.expect("reply", reply["parentId"], first["id"])
	deeper := comments(bob.call(201, "POST", path+"/comments", data{"body": "Welcome", "parentId": reply["id"]}))[2].(map[string]any)
	s.expect("a reply to a reply joins the same conversation", deeper["parentId"], first["id"])
	s.expect("an answered thread moves up", titles(""), "[How do I reverse a string? Hello everyone]")
	s.expect("vote on a comment", ann.call(200, "PUT", fmt.Sprintf("/comments/%v/vote", first["id"]), nil)["votes"], 1)
	ann.call(404, "PUT", fmt.Sprintf("/comments/%v", first["id"]), data{"body": "changed by someone else"})
	ann.call(404, "DELETE", fmt.Sprintf("/comments/%v", first["id"]), nil)

	left := comments(bob.call(200, "DELETE", fmt.Sprintf("/comments/%v", first["id"]), nil))
	s.expect("replies survive", len(left), 3)
	gone := left[0].(map[string]any)
	s.expect("deleted", gone["deleted"], true)
	s.expect("its text is gone", gone["body"], "")
	s.expect("its author is hidden", gone["author"].(map[string]any)["username"], "")
	bob.call(409, "POST", path+"/comments", data{"body": "Too late", "parentId": first["id"]})
	ann.call(200, "DELETE", fmt.Sprintf("/comments/%v", reply["id"]), nil)
	s.expect("nothing left", len(comments(admin.call(200, "DELETE", fmt.Sprintf("/comments/%v", deeper["id"]), nil))), 0)

	bob.call(403, "PUT", "/admin"+path, data{"locked": true})
	admin.call(200, "PUT", "/admin/threads/2", data{"locked": true, "pinned": true})
	s.expect("pinned first", titles(""), "[Hello everyone How do I reverse a string?]")
	ann.call(403, "POST", "/threads/2/comments", data{"body": "Hi"})
	admin.call(201, "POST", "/threads/2/comments", data{"body": "Hi"})
	admin.call(204, "DELETE", path, nil)
	ann.call(404, "GET", path, nil)
}

func (s *site) solve(name, problem, verdict string, when time.Time) {
	s.t.Helper()
	s.exec(`INSERT INTO submissions (user_id, problem_id, language, code, verdict, created_at)
		VALUES ((SELECT id FROM users WHERE username = $1), (SELECT id FROM problems WHERE slug = $2), 'python', '', $3, $4)`, name, problem, verdict, when)
}

func TestProblemListAndRoadmap(t *testing.T) {
	s := newSite(t, nil)
	ann := s.register("ann")
	s.solve("ann", "reverse-a-string", "accepted", time.Now())
	s.solve("ann", "valid-parentheses", "wrong_answer", time.Now())
	s.solve("admin", "valid-parentheses", "accepted", time.Now())
	s.solve("admin", "valid-parentheses", "accepted", time.Now())

	got := map[string]string{}
	for _, p := range ann.list("/problems") {
		got[fmt.Sprint(p["slug"])] = fmt.Sprint(p["solved"], p["attempted"], p["acceptance"])
	}
	s.expect("progress", got, map[string]string{
		"reverse-a-string": "true true 100", "valid-parentheses": "false true 67",
		"print-hello-world": "false false <nil>", "sum-of-two-numbers": "false false <nil>",
	})
	p := ann.call(200, "GET", "/problems/valid-parentheses", nil)
	s.expect("before", p["prev"], "reverse-a-string")
	s.expect("after", p["next"], "print-hello-world")
	s.expect("nothing before the first", ann.call(200, "GET", "/problems/reverse-a-string", nil)["prev"], nil)

	steps := map[string]string{}
	roadmap := ann.call(200, "GET", "/roadmap", nil)
	for _, item := range roadmap["steps"].([]any) {
		step := item.(map[string]any)
		if problems := each(step["problems"], "slug"); len(problems) > 0 {
			steps[fmt.Sprint(step["key"])] = fmt.Sprint(problems, step["solved"], step["total"])
		}
	}
	s.expect("each problem is on the last step it needs", steps, map[string]string{
		"basics": "[sum-of-two-numbers print-hello-world] 0 2", "two-pointers": "[reverse-a-string] 1 1", "stack": "[valid-parentheses] 0 1",
	})
	s.expect("solved", roadmap["solved"], 1)
	s.expect("total", roadmap["total"], 4)
}

func TestMockTest(t *testing.T) {
	s := newSite(t, nil)
	ann, bob := s.register("ann"), s.register("bob")
	s.solve("ann", "sum-of-two-numbers", "accepted", time.Now().Add(-time.Hour))

	s.expect("available", ann.call(200, "GET", "/mock-tests", nil)["available"], data{"easy": 3, "medium": 1, "hard": 0})
	ann.call(400, "POST", "/mock-tests", data{"level": "easy", "count": 0, "minutes": 30})
	ann.call(400, "POST", "/mock-tests", data{"level": "easy", "count": 2, "minutes": 5})
	ann.call(409, "POST", "/mock-tests", data{"level": "medium", "count": 2, "minutes": 30})
	test := ann.call(201, "POST", "/mock-tests", data{"level": "easy", "count": 2, "minutes": 30})
	path := fmt.Sprintf("/mock-tests/%v", test["id"])
	s.expect("running", test["running"], true)
	if left := test["secondsLeft"].(float64); left < 1790 || left > 1800 {
		t.Errorf("seconds left: %v", left)
	}
	problems := each(test["problems"], "slug")
	if len(problems) != 2 || strings.Contains(fmt.Sprint(problems), "sum-of-two-numbers") {
		t.Errorf("questions that are not solved yet must come first, got %v", problems)
	}
	ann.call(409, "POST", "/mock-tests", data{"level": "easy", "count": 1, "minutes": 30})
	bob.call(404, "GET", path, nil)
	bob.call(404, "POST", path+"/finish", nil)

	s.solve("ann", problems[0], "accepted", time.Now().Add(-time.Hour))
	s.solve("ann", problems[0], "wrong_answer", time.Now())
	s.solve("ann", problems[1], "wrong_answer", time.Now())
	s.solve("bob", problems[1], "accepted", time.Now())
	s.solve("ann", problems[0], "accepted", time.Now())
	done := ann.call(200, "POST", path+"/finish", nil)
	s.expect("finished", done["running"], false)
	s.expect("solved", done["solved"], 1)
	s.expect("tries", each(done["problems"], "tries"), "[2 1]")
	s.expect("solved before the test", each(done["problems"], "solvedBefore"), "[true false]")
	s.solve("ann", problems[1], "accepted", time.Now())
	s.expect("later answers do not count", ann.call(200, "GET", path, nil)["solved"], 1)

	mixed := ann.call(201, "POST", "/mock-tests", data{"level": "mixed", "count": 2, "minutes": 60})
	s.expect("a mixed test takes turns", each(mixed["problems"], "difficulty"), "[easy medium]")
	s.exec(`UPDATE mock_tests SET started_at = now() - interval '2 hours', ends_at = now() - interval '1 hour' WHERE finished_at IS NULL`)
	overview := ann.call(200, "GET", "/mock-tests", nil)
	s.expect("time is up", overview["running"], nil)
	s.expect("history", len(overview["history"].([]any)), 2)
	s.expect("time used", overview["history"].([]any)[0].(map[string]any)["secondsUsed"], 3600)
	ann.call(201, "POST", "/mock-tests", data{"level": "easy", "count": 1, "minutes": 30})
}

func TestNotes(t *testing.T) {
	s := newSite(t, nil)
	ann, bob := s.register("ann"), s.register("bob")
	path := "/problems/sum-of-two-numbers/note"
	s.expect("no note yet", ann.call(200, "GET", path, nil)["body"], "")
	ann.call(200, "PUT", path, data{"body": "use int64"})
	ann.call(200, "PUT", path, data{"body": "use int64, always"})
	s.expect("saved", ann.call(200, "GET", path, nil)["body"], "use int64, always")
	s.expect("notes are private", bob.call(200, "GET", path, nil)["body"], "")
	ann.call(400, "PUT", path, data{"body": strings.Repeat("a", 10001)})
	ann.call(404, "PUT", "/problems/no-such-problem/note", data{"body": "x"})
	s.browser().call(401, "GET", path, nil)
	ann.call(200, "PUT", path, data{"body": "  "})
	s.expect("an empty note is removed", ann.call(200, "GET", path, nil)["updatedAt"], nil)
}

func TestProfileDetails(t *testing.T) {
	s := newSite(t, nil)
	ann := s.register("ann")
	me := ann.call(200, "PUT", "/auth/profile", data{"public": true, "bio": "I like graphs", "website": "https://example.org", "github": "octocat"})
	s.expect("bio", me["bio"], "I like graphs")
	me = ann.call(200, "PUT", "/auth/profile", data{"location": "Pune"})
	s.expect("a missing field keeps its value", fmt.Sprintf("%v/%v/%v", me["bio"], me["profilePublic"], me["location"]), "I like graphs/true/Pune")
	ann.call(400, "PUT", "/auth/profile", data{"website": "javascript:alert(1)"})
	ann.call(200, "PUT", "/auth/profile", data{"country": "IN", "fullName": " Ann  Lee ", "work": "City College", "linkedin": "https://linkedin.com/in/ann-lee"})
	about := s.browser().call(200, "GET", "/users/ann", nil)
	s.expect("about", fmt.Sprintf("%v/%v/%v/%v", about["country"], about["fullName"], about["work"], about["linkedin"]), "IN/Ann Lee/City College/ann-lee")
	thread := ann.call(201, "POST", "/threads", data{"title": "A new thread", "body": "Hello", "topic": "general"})
	s.expect("flag next to posts", thread["author"].(data)["country"], "IN")

	s.solve("ann", "sum-of-two-numbers", "accepted", time.Now().Add(-24*time.Hour))
	streak := ann.call(200, "GET", "/streak", nil)
	s.expect("streak before today's answer", fmt.Sprintf("%v/%v", streak["days"], streak["today"]), "1/false")
	s.solve("ann", "sum-of-two-numbers", "accepted", time.Now())
	s.solve("ann", "valid-parentheses", "wrong_answer", time.Now())
	streak = ann.call(200, "GET", "/streak", nil)
	s.expect("streak", fmt.Sprintf("%v/%v", streak["days"], streak["today"]), "2/true")
	page := s.browser().call(200, "GET", "/users/ann", nil)
	s.expect("solved", page["solved"], 1)
	s.expect("easy", page["byDifficulty"].(map[string]any)["easy"], 1)
	s.expect("available", page["available"].(map[string]any)["total"], 4)
	s.expect("active days", page["calendar"].(map[string]any)["active"], 2)
	s.expect("longest streak", page["calendar"].(map[string]any)["longest"], 2)
	s.expect("topics", each(page["topics"], "name"), "[math]")
	s.expect("languages", len(page["languages"].([]any)), 1)
	s.exec(`UPDATE users SET is_blocked = TRUE WHERE username = 'ann'`)
	s.browser().call(404, "GET", "/users/ann", nil)
}

func TestLeaderboardPeriods(t *testing.T) {
	s := newSite(t, nil)
	s.register("ann")
	s.register("bob")
	s.solve("ann", "sum-of-two-numbers", "accepted", time.Now().Add(-10*24*time.Hour))
	s.solve("ann", "sum-of-two-numbers", "accepted", time.Now())
	s.solve("bob", "valid-parentheses", "accepted", time.Now())
	names := func(path string) string {
		out := []string{}
		for _, row := range s.browser().list(path) {
			out = append(out, fmt.Sprint(row["username"], row["points"]))
		}
		return fmt.Sprint(out)
	}
	s.expect("all time", names("/leaderboard"), "[bob20 ann10]")
	s.expect("month", names("/leaderboard?period=month"), "[bob20 ann10]")
	s.expect("solving it again does not count", names("/leaderboard?period=week"), "[bob20]")
	s.exec(`UPDATE users SET country = 'IN' WHERE username = 'ann'`)
	india := s.browser().list("/leaderboard?country=IN")
	s.expect("one country", names("/leaderboard?country=IN"), "[ann10]")
	s.expect("rank in the country", fmt.Sprintf("%v %v", india[0]["rank"], india[0]["country"]), "1 IN")
	s.expect("nobody from there", names("/leaderboard?country=FR"), "[]")
	s.browser().call(400, "GET", "/leaderboard?country=India", nil)
}

func TestSubmissionSpeed(t *testing.T) {
	s := newSite(t, nil)
	ann, bob := s.register("ann"), s.register("bob")
	s.register("cat")
	add := func(name string, ms int, verdict string) string {
		var id int64
		err := s.db.QueryRow(context.Background(),
			`INSERT INTO submissions (user_id, problem_id, language, code, verdict, runtime_ms, memory_kb)
			 SELECT u.id, p.id, 'python', 'x', $2, $3, $3 * 100 FROM users u, problems p
			 WHERE u.username = $1 AND p.slug = 'sum-of-two-numbers' RETURNING id`, name, verdict, ms).Scan(&id)
		if err != nil {
			t.Fatal(err)
		}
		return fmt.Sprintf("/submissions/%d/speed", id)
	}
	mine := add("ann", 50, "accepted")
	first := ann.call(200, "GET", mine, nil)["runtime"].(data)
	s.expect("nobody else", first["beats"], nil)
	s.expect("no earlier answer", first["previous"], nil)
	add("bob", 90, "accepted")
	add("bob", 80, "accepted")
	add("cat", 20, "accepted")
	add("cat", 1, "wrong_answer")
	speed := ann.call(200, "GET", mine, nil)
	s.expect("people", speed["people"], 2)
	s.expect("beats", speed["runtime"].(data)["beats"], 50)
	s.expect("memory", speed["memory"].(data)["value"], 5000)
	better := ann.call(200, "GET", add("ann", 10, "accepted"), nil)
	s.expect("fastest", better["runtime"].(data)["best"], true)
	s.expect("own earlier answer", better["runtime"].(data)["previous"], 50)
	s.expect("later answers do not count as earlier", ann.call(200, "GET", mine, nil)["runtime"].(data)["previous"], nil)
	s.exec(`UPDATE submissions SET memory_kb = 0 WHERE user_id <> (SELECT id FROM users WHERE username = 'ann')`)
	s.expect("old answers are not compared", ann.call(200, "GET", mine, nil)["people"], 0)
	bob.call(404, "GET", mine, nil)
	ann.call(404, "GET", add("ann", 5, "wrong_answer"), nil)
}

func picture(t *testing.T, width, height int) []byte {
	t.Helper()
	var out bytes.Buffer
	if err := png.Encode(&out, image.NewRGBA(image.Rect(0, 0, width, height))); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func TestProfilePhoto(t *testing.T) {
	s := newSite(t, nil)
	ann, guest := s.register("ann"), s.browser()
	guest.call(401, "PUT", "/auth/avatar", data{"image": picture(t, 256, 256)})
	s.expect("no photo at first", ann.call(200, "GET", "/auth/me", nil)["avatar"], "")
	for name, bad := range map[string][]byte{
		"empty": nil, "text": []byte("<svg onload=alert(1)>"), "not square": picture(t, 256, 200),
		"small": picture(t, 20, 20), "large": picture(t, 600, 600), "cut off": picture(t, 256, 256)[:60],
	} {
		if res, text := ann.send("PUT", "/auth/avatar", data{"image": bad}); res.StatusCode != http.StatusBadRequest {
			t.Errorf("%s: %d %s", name, res.StatusCode, text)
		}
	}
	ann.call(413, "PUT", "/auth/avatar", data{"image": make([]byte, 500<<10)})

	first := fmt.Sprint(ann.call(200, "PUT", "/auth/avatar", data{"image": picture(t, 256, 256)})["avatar"])
	res, body := guest.send("GET", "/avatars/"+first, nil)
	s.expect("photo", res.StatusCode, 200)
	s.expect("type", res.Header.Get("Content-Type"), "image/jpeg")
	if size, kind, err := image.DecodeConfig(bytes.NewReader(body)); err != nil || kind != "jpeg" || size.Width != 256 {
		t.Errorf("saved photo: %v %s %v", size, kind, err)
	}
	s.expect("profile", guest.call(200, "GET", "/users/ann", nil)["avatar"], first)
	thread := ann.call(201, "POST", "/threads", data{"title": "A new thread", "body": "Hello", "topic": "general"})
	s.expect("author", thread["author"].(data)["avatar"], first)
	path := fmt.Sprintf("/threads/%v/comments", thread["id"])
	s.expect("comment", ann.call(201, "POST", path, data{"body": "Hi"})["comments"].([]any)[0].(data)["author"].(data)["avatar"], first)

	second := fmt.Sprint(ann.call(200, "PUT", "/auth/avatar", data{"image": picture(t, 128, 128)})["avatar"])
	guest.call(404, "GET", "/avatars/"+first, nil)
	guest.call(200, "GET", "/avatars/"+second, nil)
	s.expect("removed", ann.call(200, "DELETE", "/auth/avatar", nil)["avatar"], "")
	guest.call(404, "GET", "/avatars/"+second, nil)

	third := fmt.Sprint(ann.call(200, "PUT", "/auth/avatar", data{"image": picture(t, 64, 64)})["avatar"])
	admin := s.browser().login(200, "admin", password)
	id := ann.call(200, "GET", "/auth/me", nil)["id"]
	admin.call(204, "PUT", fmt.Sprintf("/admin/users/%v", id), data{"role": "user"})
	guest.call(200, "GET", "/avatars/"+third, nil)
	admin.call(204, "PUT", fmt.Sprintf("/admin/users/%v", id), data{"removePhoto": true})
	guest.call(404, "GET", "/avatars/"+third, nil)
}

func (s *site) phone() *client {
	c := s.browser()
	c.app = true
	return c
}

func TestPhoneAppSession(t *testing.T) {
	s := newSite(t, nil)
	s.register("ann")
	phone := s.phone()
	phone.call(401, "GET", "/auth/me", nil)
	phone.login(200, "ann", password)
	at, _ := url.Parse(s.url + "/api/auth/me")
	s.expect("cookies of the app", len(phone.http.Jar.Cookies(at)), 0)
	s.expect("me", phone.call(200, "GET", "/auth/me", nil)["username"], "ann")

	// The token is only good for the app. The website keeps using its cookie, which its scripts cannot read.
	web := s.browser()
	web.token = phone.token
	web.call(401, "GET", "/auth/me", nil)
	web.login(200, "ann", password)
	s.expect("token for a website", web.token, phone.token)
	res, _ := web.send("OPTIONS", "/auth/me", nil)
	s.expect("no answer for other sites", res.Header.Get("Access-Control-Allow-Origin"), "")

	phone.call(200, "PUT", "/auth/password", data{"current": password, "password": "another-horse-10"})
	phone.call(200, "GET", "/auth/me", nil)
	web.call(401, "GET", "/auth/me", nil)
}

func TestPhoneAppGoogle(t *testing.T) {
	s := newSite(t, nil)
	secret := "a-secret-that-only-the-app-knows"
	sum := sha256.Sum256([]byte(secret))
	hash := base64.RawURLEncoding.EncodeToString(sum[:])
	ann := jwt.MapClaims{"sub": "g-ann", "email": "ann@gmail.com"}

	// The sign-in happens in the browser of the phone, which hands over to the app at the end.
	browser := s.browser()
	back, err := url.Parse(browser.throughGoogle("?app="+hash+"&next=%2Fmock", ann))
	if err != nil {
		t.Fatal(err)
	}
	s.expect("opens the app", back.Scheme+"://"+back.Host, "io.github.s4yush.codesphere://auth")
	s.expect("page", back.Query().Get("path"), "/welcome?next=%2Fmock")
	browser.call(401, "GET", "/auth/me", nil)

	ticket := back.Query().Get("ticket")
	phone := s.phone()
	phone.call(400, "POST", "/auth/app", data{"ticket": ticket, "secret": "a guess"})
	browser.call(400, "POST", "/auth/app", data{"ticket": ticket, "secret": secret})
	phone.token = ticket
	phone.call(401, "GET", "/auth/me", nil)
	s.expect("email", phone.call(200, "POST", "/auth/app", data{"ticket": ticket, "secret": secret})["email"], "ann@gmail.com")
	phone.call(200, "GET", "/auth/me", nil)

	s.exec(`UPDATE users SET is_blocked = TRUE`)
	phone.call(400, "POST", "/auth/app", data{"ticket": ticket, "secret": secret})
	back, _ = url.Parse(s.browser().throughGoogle("?app="+hash, ann))
	s.expect("refused", back.Query().Get("path"), "/login?google=blocked")
	s.expect("no ticket", back.Query().Has("ticket"), false)
	s.browser().call(400, "GET", "/auth/google/start?app=short", nil)
}

func TestDeleteAccount(t *testing.T) {
	s := newSite(t, nil)
	ann, bob := s.register("ann"), s.register("bob")
	thread := ann.call(201, "POST", "/threads", data{"title": "How to begin?", "body": "Tell me.", "topic": "help"})
	path := fmt.Sprintf("/threads/%v", thread["id"])
	bob.call(201, "POST", path+"/comments", data{"body": "Start with easy ones."})

	ann.call(400, "DELETE", "/auth/account", data{"password": "wrong"})
	ann.call(204, "DELETE", "/auth/account", data{"password": password})
	ann.call(401, "GET", "/auth/me", nil)
	ann.login(401, "ann", password)
	bob.call(404, "GET", path, nil)
	bob.call(404, "GET", "/users/ann", nil)
	s.register("ann")

	google := s.browser()
	google.throughGoogle("", jwt.MapClaims{"sub": "g-cat", "email": "cat@gmail.com"})
	name := google.call(200, "GET", "/auth/me", nil)["username"]
	google.call(400, "DELETE", "/auth/account", data{})
	google.call(204, "DELETE", "/auth/account", data{"username": name})

	s.browser().login(200, "admin", password).call(400, "DELETE", "/auth/account", data{"password": password})
}

func TestReportsAndBlocks(t *testing.T) {
	s := newSite(t, nil)
	ann, bob := s.register("ann"), s.register("bob")
	admin := s.browser().login(200, "admin", password)
	ann.call(400, "POST", "/threads", data{"title": "A bad title", "body": "you asshole", "topic": "help"})
	ann.call(400, "PUT", "/auth/username", data{"username": "asshole_1"})
	thread := ann.call(201, "POST", "/threads", data{"title": "How to begin?", "body": "Buy my course.", "topic": "help"})
	path := fmt.Sprintf("/threads/%v", thread["id"])
	bobs := bob.call(201, "POST", "/threads", data{"title": "Another question", "body": "Which language?", "topic": "help"})
	bobPath := fmt.Sprintf("/threads/%v", bobs["id"])
	comments := ann.call(201, "POST", bobPath+"/comments", data{"body": "Buy my course."})["comments"].([]any)
	comment := comments[0].(data)["id"]

	ann.call(404, "POST", "/reports", data{"thread": thread["id"], "reason": "spam"})
	bob.call(400, "POST", "/reports", data{"thread": thread["id"], "reason": "boring"})
	bob.call(400, "POST", "/reports", data{"thread": thread["id"], "username": "ann", "reason": "spam"})
	for range 2 {
		bob.call(201, "POST", "/reports", data{"thread": thread["id"], "reason": "spam", "note": "An advert"})
	}
	bob.call(201, "POST", "/reports", data{"comment": comment, "reason": "spam"})
	bob.call(201, "POST", "/reports", data{"username": "Ann", "reason": "other"})
	bob.call(403, "GET", "/admin/reports", nil)
	reports := admin.list("/admin/reports")
	s.expect("reports", len(reports), 3)
	s.expect("person", reports[2]["person"], "ann")
	s.expect("text", reports[2]["text"], "How to begin?\nBuy my course.")
	s.expect("thread of a comment", reports[1]["threadId"], bobs["id"])
	admin.call(204, "DELETE", fmt.Sprintf("/admin/reports/%v", reports[2]["id"]), nil)
	s.expect("left", len(admin.list("/admin/reports")), 2)

	bob.call(404, "PUT", "/users/bob/block", nil)
	bob.call(204, "PUT", "/users/ANN/block", nil)
	bob.call(204, "PUT", "/users/ann/block", nil)
	_, text := bob.send("GET", "/blocks", nil)
	s.expect("blocked", strings.TrimSpace(string(text)), `["ann"]`)
	s.expect("threads", bob.call(200, "GET", "/threads", nil)["total"], 1.0)
	bob.call(404, "GET", path, nil)
	hidden := bob.call(200, "GET", bobPath, nil)["comments"].([]any)[0].(data)
	s.expect("hidden", hidden["hidden"], true)
	s.expect("hidden text", hidden["body"], "")
	s.expect("others still see it", admin.call(200, "GET", bobPath, nil)["comments"].([]any)[0].(data)["body"], "Buy my course.")
	bob.call(204, "DELETE", "/users/ann/block", nil)
	bob.call(200, "GET", path, nil)
}
