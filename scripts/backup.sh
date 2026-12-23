#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
KEEP_DAYS="${KEEP_DAYS:-14}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"

set -a
. ./.env
set +a

mkdir -p "$BACKUP_DIR"
umask 077
file="$BACKUP_DIR/codesphere-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"

if ! docker compose -f "$COMPOSE_FILE" exec -T db sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --clean --if-exists' \
  | gzip -9 > "$file"; then
  rm -f "$file"
  echo "backup failed" >&2
  exit 1
fi

find "$BACKUP_DIR" -name 'codesphere-*.sql.gz' -mtime +"$KEEP_DAYS" -delete

if [ -n "${BACKUP_REMOTE:-}" ] && command -v rclone >/dev/null 2>&1; then
  rclone copy "$file" "$BACKUP_REMOTE"
fi

echo "backup written: $file"
