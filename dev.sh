#!/usr/bin/env bash
set -euo pipefail

SITE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BENCHPRESS_DIR="$(dirname "$SITE_DIR")/benchpress"
IMAGE_NAME="${IMAGE_NAME:-benchpress}"

if ! docker image inspect "$IMAGE_NAME" >/dev/null 2>&1; then
  printf "Local Benchpress image '%s' not found. Build it with: %s/build.sh\n" \
    "$IMAGE_NAME" "$BENCHPRESS_DIR" >&2
  exit 1
fi

mkdir -p "$SITE_DIR/_site"
docker run --rm --init -it \
  --user "$(id -u):$(id -g)" \
  --publish 8080:8080 \
  -e SITE_URL="http://localhost:8080" \
  -e SITE_BASE_PATH="/" \
  -v "$SITE_DIR/content:/app/content:ro,Z" \
  -v "$SITE_DIR/config:/app/config:ro,Z" \
  -v "$SITE_DIR/data:/app/data:ro,Z" \
  -v "$SITE_DIR/components:/app/components:ro,Z" \
  -v "$SITE_DIR/theme:/app/theme:Z" \
  -v "$SITE_DIR/node_modules:/app/theme/node_modules:ro,Z" \
  -v "$SITE_DIR/_site:/app/_site:Z" \
  "$IMAGE_NAME" npm run dev
