# Security

## What is in place

| Area | Implementation |
| --- | --- |
| Secrets | No secret is in the frontend bundle. The backend reads secrets only from environment variables. It refuses to start with a placeholder or short `JWT_SECRET`, a placeholder database URL, or an admin password under 12 characters. `.env` is in `.gitignore` and `.dockerignore`, and `sample.env` holds only `CHANGE_ME` values. Compose passes the backend only the variables it needs. |
| Sessions | Cookie that is `HttpOnly`, `Secure` (HTTPS), `SameSite=Strict`, limited to `/api` and valid for 24 hours. No token is stored in `localStorage`, so a script injected into a page cannot read the session. Every request checks the account in the database: a blocked user is out at once, and changing or resetting the password, or pressing "Log out other devices", ends all other sessions. |
| Phone app | The app uses no cookies. It sends its session in the `Authorization` header, keeps it in the protected storage of the phone for up to 90 days after the last use, and asks the API only from its own two addresses. Google sign-in happens in the browser of the phone and comes back with a ticket that is valid for two minutes and only together with a secret that never left the app. |
| Passwords | bcrypt, cost 12, 10 to 72 characters, common passwords and username or email matches rejected, constant-time dummy comparison for unknown accounts so timing does not reveal which accounts exist. |
| Google sign-in | OpenID Connect code flow with PKCE, state and nonce. Only the email address is requested. An existing account is taken over by Google only when Google runs that mailbox and the address was never confirmed here; then the old password and all sessions are removed. In every other case the owner has to log in with the password and connect Google in Settings. |
| Authorization | Every `/api/admin/*` route checks the admin role against the database on each request. Submissions, mock tests, dashboard and history are filtered by the logged-in user. Hidden test cases are never returned to users. Unpublished problems are not served. |
| CSRF | `SameSite=Strict` plus a required `X-Requested-With` header on every state-changing request plus an `Origin` check. |
| Input handling | Request bodies are size limited (512 KB, admin 4 MB, import 8 MB), unknown JSON fields and trailing data are rejected, control characters and invalid UTF-8 are stripped, every field has length and format validation, and all SQL uses bound parameters. React escapes all output. Posts and comments are shown as text, never as HTML. |
| Rate limits per IP | 600 requests per minute, 20 logins and 40 Google steps per 10 minutes, 10 sign-ups per hour. After 5 wrong passwords an account waits 15 minutes. |
| Rate limits per user | 30 runs, 15 submits, 60 votes and 60 saved notes per minute, 30 comments per 10 minutes, 10 new discussions, 20 mock tests and 20 account changes per hour. |
| Visitor address | Caddy passes on the address of the connection and drops what the visitor claims. Only requests from Cloudflare's own addresses may name the real visitor. |
| Bot protection | Hidden field and a minimum fill time on sign-up, plus the limits above. With Turnstile keys, Cloudflare checks every sign-up by email. |
| Headers | API: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-*`, `default-src 'none'` CSP, `Cache-Control: no-store`, HSTS. Frontend: strict CSP. The only foreign address allowed is `challenges.cloudflare.com`, for Turnstile; the editor and the fonts are part of the build. |
| HTTPS | Caddy gets and renews a certificate for `DOMAIN` by itself and redirects HTTP to HTTPS. |
| Errors | No debug mode, no pprof, no source maps. Unexpected errors return a general message and are logged on the server only. |
| Database | Not reachable from outside. It sits on an internal Docker network that only the backend joins. SCRAM-SHA-256 authentication. |
| Code execution | Each test runs in a new container with no network, a read-only root, 64 MB of scratch space, 256 MB of memory (Java 512 MB), half a CPU, at most 128 processes, no capabilities, no root, `no-new-privileges`, an output cap and a hard time limit. `MAX_CONCURRENT_RUNS` limits how many run at once. |
| Containers | The frontend runs as a non-root nginx image. Containers use `cap_drop: ALL`, `no-new-privileges` and read-only file systems where possible. |
| Dependencies | GitHub runs `govulncheck`, `npm audit` and a scan for leaked secrets on every push. |

## Accounts and email

- Reset and verification links carry a random 256 bit token. Only its SHA-256 hash is stored, each link works once, reset links expire after 1 hour and verification links after 24 hours, and requesting a new link cancels the old one.
- The answer to "forgot password" is the same whether or not the email exists, and is limited per IP and per email.
- Public profiles show the username, photo, solved counts, activity, languages, topics, badges, recent solves and what people wrote about themselves: full name, country, city, company or school, a short text, website, GitHub and LinkedIn names. The website must be an `http` or `https` address, and links are marked `nofollow`. Users can turn the profile off in Settings. Email addresses are never public.
- Profile photos are cut to 256 pixels in the browser. The server accepts only square JPG or PNG pictures of up to 512 pixels, draws them again as JPG and stores that, so no other data in the file is kept. Everyone who has the address of a photo can open it. Administrators can remove a photo, and the photo of a blocked account is no longer served.
- Notes on a question are returned only to the account that wrote them.
- Posts, comments and profiles can be reported, and the reports are in the admin area under **Reports**. People do not see posts of those they blocked. A short word filter refuses the worst insults.
- Deleting an account needs the password, or the username for accounts that only use Google. It removes the profile, submissions, notes, mock tests and posts at once. Old backups still contain them, so keep backups for 30 days at most, as the Privacy Policy says.
- Email verification is recorded but not required to use the site.

## Risks you must handle yourself

1. **Docker socket.** The backend needs `/var/run/docker.sock` to start sandbox containers. Anyone who gets code execution inside the backend container controls the host. Run this stack on a machine that holds nothing else, keep it patched, and consider rootless Docker or gVisor for the sandbox.
2. **Backups.** Run `scripts/backup.sh` every night and test a restore.
3. **Legal text.** The Privacy Policy and Terms are templates. Add a real contact address and have them reviewed for your country.
4. **Admin account.** Use a long password that you use nowhere else.
5. **Before you invite people**, run `scripts/security-audit.sh`. It checks `.env`, searches the Git history for secrets and runs `govulncheck` and `npm audit` when they are installed.

## Reporting

Send security reports to the contact address you publish on the site.
