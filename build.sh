#!/usr/bin/env bash
IMAGE_NAME="${IMAGE_NAME:-ghcr.io/association-mallouestan/benchpress:main}"
mkdir -p _site
docker pull "$IMAGE_NAME"
docker run --rm --user "$(id -u):$(id -g)" \
  -e SITE_URL=https://example.com \
  -v "$PWD/content:/app/content:Z" \
  -v "$PWD/config:/app/config:Z" \
  -v "$PWD/data:/app/data:Z" \
  -v "$PWD/components:/app/components:Z" \
  -v "$PWD/theme:/app/theme":Z \
  -v "$PWD/node_modules:/app/theme/node_modules:ro,Z" \
  -v "$PWD/_site:/app/_site":Z \
  "$IMAGE_NAME"