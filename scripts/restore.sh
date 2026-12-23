#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [ $# -ne 1 ] || [ ! -f "$1" ]; then
  echo "usage: scripts/restore.sh backups/codesphere-YYYYMMDDTHHMMSSZ.sql.gz" >&2
  exit 1
fi

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"

set -a
. ./.env
set +a

printf 'This replaces the current database "%s" with %s. Type yes to continue: ' "$POSTGRES_DB" "$1"
read -r answer
[ "$answer" = "yes" ] || { echo "cancelled"; exit 1; }

gzip -t "$1"
gunzip -c "$1" | docker compose -f "$COMPOSE_FILE" exec -T db sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
echo "restore finished"
