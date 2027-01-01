#!/usr/env bash

set -euo pipefail

export GOOGLE_SERVICE_ACCOUNT_JSON="$(cat ~/Downloads/stmp-serveur-ade298cda1db.json)"

export GOOGLE_DRIVE_FOLDER_ID=1AV8mGOaFnUYFs23kovEnFK08M5y9MTtH

node .github/scripts/connectors/google-sheets/extract.js

node .github/scripts/connectors/core/sync.mjs