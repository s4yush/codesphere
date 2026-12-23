#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo: sudo bash scripts/setup-vps.sh" >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
docker compose version >/dev/null 2>&1 || { echo "Docker Compose plugin is missing" >&2; exit 1; }

if command -v ufw >/dev/null 2>&1; then
  ufw allow 22/tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw --force enable
fi

if [ ! -f .env ]; then
  read -rp "Domain, for example codesphere.example.com: " DOMAIN
  DOMAIN="${DOMAIN#*://}"
  DOMAIN="${DOMAIN%%/*}"
  read -rp "Admin username [admin]: " ADMIN_USER
  ADMIN_USER="${ADMIN_USER:-admin}"
  read -rp "Admin email: " ADMIN_EMAIL
  DB_PASS="$(openssl rand -hex 16)"
  JWT="$(openssl rand -hex 32)"
  ADMIN_PASS="$(openssl rand -base64 24 | tr -d '/+=\n' | cut -c1-20)"
  umask 077
  cat > .env <<ENVFILE
DOMAIN=$DOMAIN
POSTGRES_USER=codesphere
POSTGRES_PASSWORD=$DB_PASS
POSTGRES_DB=codesphere
JWT_SECRET=$JWT
ADMIN_USERNAME=$ADMIN_USER
ADMIN_EMAIL=$ADMIN_EMAIL
ADMIN_PASSWORD=$ADMIN_PASS
MAX_CONCURRENT_RUNS=$(nproc)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
ENVFILE
  echo
  echo "Admin login: $ADMIN_USER / $ADMIN_PASS"
  echo "Save this password now. It is not shown again."
  echo
fi

# The proxy container runs without root overrides, so its config must be world-readable.
chmod a+r Caddyfile Caddyfile.api
mkdir -p /var/lib/codesphere-runs
docker compose up -d --build
docker compose ps
echo
echo "Open https://$(grep '^DOMAIN=' .env | cut -d= -f2)"
