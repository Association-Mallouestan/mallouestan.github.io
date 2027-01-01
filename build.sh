#!/usr/bin/env bash
mkdir -p _site
docker run --rm --user "$(id -u):$(id -g)" \
  -e SITE_URL=https://example.com \
  -v "$PWD/content:/app/content:Z" \
  -v "$PWD/config:/app/config:Z" \
  -v "$PWD/data:/app/data:Z" \
  -v "$PWD/components:/app/components:Z" \
  -v "$PWD/theme:/app/theme":Z \
  -v "$PWD/node_modules:/app/theme/node_modules:ro,Z" \
  -v "$PWD/_site:/app/_site":Z \
  benchpress