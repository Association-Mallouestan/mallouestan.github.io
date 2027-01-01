#!/usr/bin/env bash
# Synchronise le site en local, dans le même ordre que le workflow GitHub.
#
# Le dossier .secrets/ (ignoré par git) doit contenir :
#   *.json                  la clé du compte de service Google (un seul fichier)
#   GOOGLE_DRIVE_FOLDER_ID  l'identifiant du dossier Drive
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

fail() { echo "Erreur : $1" >&2; exit 1; }

keys=(.secrets/*.json)
[[ -f "${keys[0]}" ]] || fail "aucune clé .json dans .secrets/"
[[ ${#keys[@]} -eq 1 ]] || fail "plusieurs fichiers .json dans .secrets/, n'en garder qu'un"
[[ -s .secrets/GOOGLE_DRIVE_FOLDER_ID ]] || fail ".secrets/GOOGLE_DRIVE_FOLDER_ID est absent ou vide"

GOOGLE_SERVICE_ACCOUNT_JSON="$(cat "${keys[0]}")"
GOOGLE_DRIVE_FOLDER_ID="$(tr -d '[:space:]' < .secrets/GOOGLE_DRIVE_FOLDER_ID)"
export GOOGLE_SERVICE_ACCOUNT_JSON GOOGLE_DRIVE_FOLDER_ID

connectors=.github/scripts/connectors

echo "1/3 Google Sheets -> config/"
node "$connectors/google-sheets/extract.js"
rm -rf config
mv .cache/google-sheets config

if node "$connectors/core/settings.mjs" | grep -qx "google_drive=true"; then
  echo "2/3 Dossiers Drive (rclone)"
  RCLONE_CONFIG_GDRIVE_TYPE=drive \
  RCLONE_CONFIG_GDRIVE_SCOPE=drive.readonly \
  RCLONE_CONFIG_GDRIVE_ROOT_FOLDER_ID="$GOOGLE_DRIVE_FOLDER_ID" \
  RCLONE_CONFIG_GDRIVE_SERVICE_ACCOUNT_CREDENTIALS="$GOOGLE_SERVICE_ACCOUNT_JSON" \
    node "$connectors/google-drive/cache.mjs"
else
  echo "2/3 Connecteur google-drive désactivé, rclone ignoré"
fi

echo "3/3 Google Docs -> content/"
node "$connectors/core/sync.mjs"
