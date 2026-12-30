<p align="center"><img src="frontend/public/favicon.svg" width="76" alt=""></p>
<h1 align="center">CodeSphere</h1>
<p align="center">
  A LeetCode-style website and phone app for practicing coding questions.<br>
  Write code in seven languages and check it against hidden tests in seconds.
</p>
<p align="center"><b><a href="https://85-155-182-67.sslip.io">Open the live website</a> · <a href="https://85-155-182-67.sslip.io/app">Get the app</a></b></p>
<p align="center">
  <a href="https://85-155-182-67.sslip.io"><img src="https://img.shields.io/website?url=https%3A%2F%2F85-155-182-67.sslip.io&label=website&up_message=live" alt="Website status"></a>
  <a href="https://github.com/s4yush/codesphere/releases/latest"><img src="https://img.shields.io/github/v/release/s4yush/codesphere?label=release" alt="Latest release"></a>
  <a href="https://github.com/s4yush/codesphere/actions/workflows/ci.yml"><img src="https://github.com/s4yush/codesphere/actions/workflows/ci.yml/badge.svg?branch=main" alt="Result of the automatic checks"></a>
</p>
<p align="center">
  <a href="#what-it-can-do">Features</a> ·
  <a href="#pictures">Pictures</a> ·
  <a href="#the-phone-app">Phone app</a> ·
  <a href="#put-it-on-a-server">Install</a> ·
  <a href="#releases-and-packages">Releases and packages</a> ·
  <a href="#work-on-the-code">Work on the code</a>
</p>

![A solved question with the editor, the runtime, the memory and a comparison with other solutions](docs/images/problem.jpg)

## Try it

1. Open **https://85-155-182-67.sslip.io**. Everyone can read the questions, also without an account.
2. Choose **Continue with Google**, or sign up with an email address and a password. The account works at once.
3. Open a question, write your code in C, C++, Java, Python, JavaScript, Go or Rust and press **Submit**.

## What it can do

| Part | What you get |
| --- | --- |
| Questions | Areas, difficulty, tags, filters, saved questions, hints, an editorial that opens after solving, a question of the day |
| Editor | Panels you can resize or open in full screen, runs on the samples or on your own input, submits against every test |
| Runtime and memory | Both are measured inside the container. A chart shows how many other solutions in the same language yours beats |
| Your work | Code that saves itself, earlier versions of it, all your submissions, private notes on every question, a stopwatch |
| Roadmap | 13 topics from first programs to number theory. A question joins a topic through its tags |
| Mock test | Random questions and a clock. Hints, editorials and discussions stay closed until the test ends |
| Discuss | Posts and replies with code blocks, votes, topics and search. Every question has its own discussions. You can report posts and block people |
| Progress | A streak, a calendar with a year of activity, charts by difficulty and area |
| Leaderboard | For the week, the month and all time, worldwide or for one country |
| Accounts | Sign-up by email or with Google, a username of your choice, a profile photo, change of username and password, log out on other devices, delete the account with all its data |
| Profile | Name, country flag, company or school, links, languages, topics, badges and a year of activity |
| Everywhere | Dark and light mode, search with Ctrl + K (⌘ K on a Mac), works on phones, with an editor made for touch |
| Admin | Add, edit, import and check questions, manage areas and users, answer reports, moderate discussions, see statistics about questions and page views |

## Pictures

They show example data.

| Dashboard | Questions |
| --- | --- |
| ![Dashboard with a globe of questions, progress and a calendar](docs/images/home.jpg) | ![List of questions with filters and progress](docs/images/list.jpg) |

| Mock test | Discuss |
| --- | --- |
| ![A running mock test](docs/images/mock.jpg) | ![List of discussions with votes and replies](docs/images/discuss.jpg) |

| Leaderboard | Profile in light mode |
| --- | --- |
| ![Leaderboard with medals and country flags](docs/images/leaderboard.jpg) | ![Public profile with a country flag, badges and a year of activity](docs/images/profile.jpg) |

![First page with a turning globe made of code](docs/images/landing.jpg)

![First page, dashboard and a question on a phone](docs/images/phone.jpg)

## The phone app

The app for Android and the iPhone has the same questions, account and progress as the website. On top of that:

- a row of keys for brackets, operators and Tab above the keyboard
- a daily reminder at the time you choose
- questions you opened stay readable without a connection

**Android:** download it from [the app page](https://85-155-182-67.sslip.io/app). **iPhone:** open the website in Safari and choose *Share*, then *Add to Home Screen*. The app is not in Google Play or the App Store yet.

How to build it, change it and send it to the stores: [mobile/README.md](mobile/README.md).

## Built with

| Part | Technology |
| --- | --- |
| Website | React 18, React Router, Vite, Monaco editor on computers, CodeMirror on phones |
| Phone app | Capacitor, with the pages of the website inside the app |
| API | Go, PostgreSQL 16 |
| Code runner | Docker, one image per language and one new container per test |
| Web server | Caddy with automatic HTTPS, nginx for the static files |
| Checks | GitHub Actions: tests, build, scans for security holes and leaked secrets |

## How it works

```
Browser --HTTPS--> Caddy
                     |-- /api/*  --> Go backend --> PostgreSQL
                     |                   `--> Docker: one short-lived container per test
                     `-- the rest --> nginx with the React build
```

Submitted code runs in a new container each time: no network, a read-only file system, no root, and limits on memory, CPU, time and output.

| Folder | Contents |
| --- | --- |
| `backend/` | Go API: accounts, questions, submissions, discussions, roadmap, mock tests, admin |
| `backend/database/migrations/` | Database changes. They run by themselves at every start |
| `frontend/` | React and Vite |
| `mobile/` | The projects for Android and the iPhone, texts and pictures for the stores |
| `sandbox/` | One Docker image per language |
| `scripts/` | Server setup, backup, restore, security check, building the images |
| `docs/` | Longer guides |

## Put it on a server

You need a Linux server (Ubuntu 22.04 or 24.04) with 2 CPUs, 4 GB of memory and 30 GB of disk, and a domain that points to it. No domain yet? `203-0-113-10.sslip.io` points to the server `203.0.113.10` for free, so write your own address that way.

```
git clone https://github.com/s4yush/codesphere.git
cd codesphere
sudo bash scripts/setup-vps.sh
```

The script installs Docker, opens the ports 22, 80 and 443, asks for your domain, a name and an email address for the admin, creates random passwords, and starts everything. It prints the admin password once, so save it. The first build takes 10 to 20 minutes. Then open `https://YOUR_DOMAIN`; the HTTPS certificate comes by itself. A new site starts with 4 example questions, and [Add questions](#add-questions) shows how to add more.

- Step by step, with fixes for common problems: [docs/VPS.md](docs/VPS.md)
- Frontend on Vercel, backend on a server: [docs/DEPLOY-VERCEL.md](docs/DEPLOY-VERCEL.md)
- Backups, email, updates and logs: [docs/OPERATIONS.md](docs/OPERATIONS.md)

## Releases and packages

[Releases](https://github.com/s4yush/codesphere/releases) lists the versions and what changed in each. Every release comes with two finished images for `linux/amd64`:

| Image | Contents |
| --- | --- |
| [`ghcr.io/s4yush/codesphere-backend`](https://github.com/s4yush/codesphere/pkgs/container/codesphere-backend) | The Go API |
| [`ghcr.io/s4yush/codesphere-frontend`](https://github.com/s4yush/codesphere/pkgs/container/codesphere-frontend) | nginx with the React build, for any domain |

With them your server does not have to build the website and the API for an update. After the setup, add these two lines to `.env`:

```
COMPOSE_FILE=docker-compose.yml:docker-compose.images.yml
CODESPHERE_VERSION=1.1.0
```

Then load the images and start them:

```
docker compose pull backend frontend
docker compose up -d
```

For a later version, run `git pull`, change `CODESPHERE_VERSION` and repeat both commands. The small images for the seven languages are still built on your server.

## Settings

All settings are in the file `.env`. After a change run `docker compose up -d`.

| Name | Needed | Meaning |
| --- | --- | --- |
| `DOMAIN` | yes | Address of the site without `https://` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | yes | Database. Use only letters and numbers in the password |
| `JWT_SECRET` | yes | Signs the login cookies. Make one with `openssl rand -hex 32` |
| `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | yes | First admin account. The password needs 12 or more characters |
| `COMPOSE_FILE`, `CODESPHERE_VERSION` | no | Use the finished images of a version, see [Releases and packages](#releases-and-packages) |
| `MAX_CONCURRENT_RUNS` | no | How many programs may run at the same time. One per CPU is a good value |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | no | Mail server for password reset and email confirmation |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | Turns on "Continue with Google" |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | no | Turns on Cloudflare's check against bots on the sign-up page |

### Google sign-in

1. Open the [Clients page of the Google Auth Platform](https://console.cloud.google.com/auth/clients). If Google asks for it, create a project and register the app: any app name, your email address, audience **External**.
2. Choose **Create client** and the type **Web application**.
3. Under **Authorized redirect URIs** add `https://YOUR_DOMAIN/api/auth/google/callback`.
4. Choose **Create** and copy the client ID and the client secret. Google shows the secret only once.
5. On the **Branding** page enter the home page `https://YOUR_DOMAIN/` and the privacy policy `https://YOUR_DOMAIN/privacy`, then save. Leave the logo empty, otherwise Google has to review the app first.
6. On the **Audience** page choose **Publish app**, so that every Google account can sign in.
7. Put both values into `.env` and run `docker compose up -d`.

The button appears on the log in and sign-up pages. People choose between all Google accounts of their browser. CodeSphere asks Google only for the email address. Until Google has verified your brand, its page shows your domain instead of the app name.

### Cloudflare

**Protection against bots.** Add a widget for your domain in [Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile), then put its site key and secret key into `.env`. This works with any domain.

**Cloudflare in front of the site.** This needs your own domain on Cloudflare. Set the DNS record of the site to **Proxied** and the SSL/TLS mode to **Full (strict)**. Nothing has to change on the server: the `Caddyfile` already trusts Cloudflare's addresses, so the login limits still see the real visitor.

## Add questions

Log in as admin and open **Admin**.

- **Add question** has fields for everything. Choose a roadmap topic there and the question shows up on the Roadmap. After saving, run your own solution against all tests to check them.
- **Import** takes up to 100 questions as JSON:

```json
{
  "problems": [
    {
      "title": "Biggest Number",
      "category": "dsa",
      "difficulty": "easy",
      "statement": "Print the biggest of n numbers.",
      "inputFormat": "The first line has n. The second line has n numbers.",
      "outputFormat": "One number.",
      "constraints": "1 <= n <= 1000",
      "timeLimitMs": 2000,
      "published": true,
      "tags": ["array"],
      "hints": ["Remember the biggest number you have seen so far."],
      "editorial": "Go through the numbers once and keep the biggest.",
      "tests": [
        { "input": "3\n4 9 2\n", "expectedOutput": "9", "isSample": true },
        { "input": "1\n-5\n", "expectedOutput": "-5", "isSample": false }
      ]
    }
  ]
}
```

`category` is the short name of an area: `dsa`, `language` or `problem-solving`. Tests with `isSample` are shown to everyone, the others stay hidden. Programs read the input from standard input and print the answer. Spaces at the end of a line do not matter. Java programs need `public class Main`.

## Work on the code

You need Go 1.26, Node 22, PostgreSQL 16 and Docker.

```
docker compose build sandbox-c sandbox-cpp sandbox-java sandbox-python sandbox-go sandbox-rust sandbox-javascript
cp .env.local.example .env      # then fill in the values
cd backend && go run .          # API on port 8080
cd frontend && npm install && npm run dev      # site on http://localhost:3000
```

Tests:

```
cd backend && go test ./...
```

The API tests need a PostgreSQL user that may create databases. Without this setting they are skipped:

```
TEST_DATABASE_URL='postgres://postgres:PASSWORD@localhost:5432/postgres?sslmode=disable' go test ./...
```

GitHub runs all of them on every push, together with a build of the frontend and scans for known security holes and leaked secrets. It also builds both images and starts them once. A change to the pages or the app builds the app for both kinds of phones, too.

**Make a release.** Add a section such as `## 1.2.0 (2027-01-31)` to [CHANGELOG.md](CHANGELOG.md), push it, then push a tag with the same number:

```
git tag v1.2.0
git push origin v1.2.0
```

GitHub runs all checks, publishes the images and writes the release from that section.

## Security

What is protected and how, and what you have to take care of yourself: [docs/SECURITY.md](docs/SECURITY.md). Most important: the backend controls Docker, so run CodeSphere on a server that holds nothing else, and run `scripts/security-audit.sh` before you invite people.
