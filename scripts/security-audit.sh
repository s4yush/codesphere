#!/usr/bin/env bash
set -u
cd "$(dirname "$0")/.."
fail=0
note() { printf '%s\n' "$*"; }
bad() { printf 'FAIL: %s\n' "$*"; fail=1; }
ok() { printf 'ok:   %s\n' "$*"; }

if [ -f .env ]; then
  for key in JWT_SECRET POSTGRES_PASSWORD ADMIN_PASSWORD; do
    value=$(grep -E "^${key}=" .env | head -1 | cut -d= -f2-)
    case "$value" in
      ""|*CHANGE_ME*|*change-this*|*changeme*) bad "$key is empty or still a placeholder" ;;
      *) ok "$key is set" ;;
    esac
  done
  jwt=$(grep -E "^JWT_SECRET=" .env | head -1 | cut -d= -f2-)
  [ "${#jwt}" -ge 32 ] && ok "JWT_SECRET length ${#jwt}" || bad "JWT_SECRET shorter than 32 characters"
  perms=$(stat -c '%a' .env 2>/dev/null || stat -f '%Lp' .env)
  [ "$perms" = "600" ] || [ "$perms" = "400" ] && ok ".env permissions $perms" || bad ".env permissions are $perms, run: chmod 600 .env"
else
  bad ".env not found, copy sample.env to .env first"
fi

if git rev-parse --git-dir >/dev/null 2>&1; then
  if git ls-files --error-unmatch .env >/dev/null 2>&1; then bad ".env is tracked by git"; else ok ".env is not tracked"; fi
  if git log --all --oneline -- .env | grep -q .; then bad ".env exists in git history, rotate every secret in it and rewrite history"; else ok ".env never committed"; fi
  pattern='(BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|xox[baprs]-[A-Za-z0-9-]{10,}|sk_live_[A-Za-z0-9]{16,}|(JWT_SECRET|PASSWORD|SECRET|TOKEN|API_KEY)[A-Z_]*[=:][ ]*[A-Za-z0-9+/_-]{16,})'
  hits=$(git log --all -p --no-color 2>/dev/null | grep -E '^\+' | grep -Ei "$pattern" | grep -vi 'CHANGE_ME' | head -5)
  if [ -n "$hits" ]; then bad "possible secrets in git history:"; printf '%s\n' "$hits" | cut -c1-120; else ok "no obvious secrets in git history"; fi
  command -v gitleaks >/dev/null 2>&1 && { gitleaks detect --source . --redact >/dev/null 2>&1 && ok "gitleaks clean" || bad "gitleaks found leaks"; } || note "skip: gitleaks not installed, install it for a deeper history scan"
else
  note "skip: not a git repository, history scan not possible"
fi

leaks=$(grep -rIl --exclude-dir=node_modules --exclude-dir=.git --exclude=sample.env --exclude=security-audit.sh --exclude=SECURITY.md --exclude=README.md -E '(BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|sk_live_)' . 2>/dev/null)
[ -z "$leaks" ] && ok "no private keys in working tree" || bad "possible secrets in: $leaks"

grep -q '^\.env$' .gitignore && ok ".env is git-ignored" || bad ".env is not in .gitignore"
grep -q '^\.env$' .dockerignore && ok ".env is docker-ignored" || bad ".env is not in .dockerignore"

if command -v govulncheck >/dev/null 2>&1; then (cd backend && govulncheck ./...) && ok "govulncheck clean" || bad "govulncheck reported vulnerabilities"; else note "skip: install with go install golang.org/x/vuln/cmd/govulncheck@latest"; fi
if command -v npm >/dev/null 2>&1 && [ -f frontend/package-lock.json ]; then (cd frontend && npm audit --omit=dev --audit-level=high) && ok "npm audit clean" || bad "npm audit reported vulnerabilities"; else note "skip: run npm install in frontend first so package-lock.json exists"; fi

if command -v docker >/dev/null 2>&1 && [ -f .env ]; then docker compose config -q 2>/dev/null && ok "docker compose config valid" || bad "docker compose config failed"; fi

[ "$fail" -eq 0 ] && note "Audit passed." || { note "Audit found problems."; exit 1; }
