#!/usr/bin/env bash
# Builds the backend and frontend images and starts them once to see that they work.
# Usage: scripts/build-images.sh VERSION
set -euo pipefail
cd "$(dirname "$0")/.."

version="${1:?give a version, for example 1.0.0}"
prefix="${IMAGE_PREFIX:-ghcr.io/s4yush/codesphere}"
net="codesphere-check-$$"
trap 'docker rm -f "$net-db" "$net-api" "$net-web" > /dev/null 2>&1 || true; docker network rm "$net" > /dev/null 2>&1 || true' EXIT

build() {
  # GitHub Packages refuses the first push of an image that has an attestation next to it.
  docker build "./$1" -t "$prefix-$1:$version" "${@:3}" --provenance=false --sbom=false \
    --label "org.opencontainers.image.source=https://github.com/s4yush/codesphere" \
    --label "org.opencontainers.image.version=$version" \
    --label "org.opencontainers.image.description=$2"
}
build backend "API of CodeSphere, a LeetCode-style website for practicing coding questions"
# nginx puts the real address of the site in place of this one, so one image fits every domain.
build frontend "Website of CodeSphere, a LeetCode-style website for practicing coding questions" \
  --build-arg VITE_SITE_URL=https://codesphere.invalid

docker network create "$net" > /dev/null
docker run -d --name "$net-db" --network "$net" -e POSTGRES_PASSWORD=check postgres:16-alpine > /dev/null
for _ in $(seq 30); do
  docker exec "$net-db" pg_isready -h 127.0.0.1 -U postgres > /dev/null 2>&1 && break
  sleep 1
done
docker run -d --name "$net-api" --network "$net" -p 127.0.0.1:18080:8080 --read-only --cap-drop ALL \
  -e DATABASE_URL="postgres://postgres:check@$net-db:5432/postgres?sslmode=disable" \
  -e JWT_SECRET="$(openssl rand -hex 32)" -e ALLOWED_ORIGIN=https://example.org \
  "$prefix-backend:$version" > /dev/null
docker run -d --name "$net-web" -p 127.0.0.1:18081:8080 --read-only --tmpfs /tmp --cap-drop ALL \
  "$prefix-frontend:$version" > /dev/null

ok=
for _ in $(seq 30); do
  if curl -fsS http://127.0.0.1:18080/api/problems 2> /dev/null | grep -q sum-of-two-numbers &&
    curl -fsS http://127.0.0.1:18081/ > /dev/null 2>&1; then ok=1; break; fi
  sleep 1
done
if [ -z "$ok" ]; then
  echo "The images do not answer:" >&2
  docker logs "$net-api" >&2
  docker logs "$net-web" >&2
  exit 1
fi
page="$(curl -fsS -H 'Host: code.example.org' http://127.0.0.1:18081/)"
map="$(curl -fsS -H 'Host: code.example.org' http://127.0.0.1:18081/sitemap.xml)"
grep -q 'rel="canonical" href="https://code.example.org/"' <<< "$page"
grep -q '<loc>https://code.example.org/problems</loc>' <<< "$map"
if grep -q codesphere.invalid <<< "$page$map"; then
  echo "The address of the site is not filled in" >&2
  exit 1
fi
echo "Both images work: $prefix-backend:$version and $prefix-frontend:$version"
