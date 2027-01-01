#!/usr/bin/env bash
set -euo pipefail

SITE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
IMAGE_NAME="${IMAGE_NAME:-ghcr.io/association-mallouestan/benchpress:main}"

docker pull "$IMAGE_NAME"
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
