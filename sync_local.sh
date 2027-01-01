#!/usr/bin/env bash
# Synchronise le site en local, dans le même ordre que le workflow GitHub.
#
# Le dossier .secrets/ (ignoré par git) doit contenir :
#   *.json                  la clé du compte de service Google (un seul fichier)
#   GOOGLE_DRIVE_FOLDER_ID  l'identifiant du dossier Drive
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

usage() {
  cat <<'EOF'
Usage: ./sync_local.sh <flag> [flags...]

Available flags:
  --all      Run all sync steps
  --sheets   Sync Google Sheets into config/ and data/
  --drive    Sync Drive folders via rclone
  --docs     Sync Google Docs into content/
  --help     Show this help message
EOF
}

if [[ $# -eq 0 ]]; then
  echo "Error: at least one flag is required." >&2
  echo >&2
  usage >&2
  exit 1
fi

run_sheets=false
run_drive=false
run_docs=false

for arg in "$@"; do
  case "$arg" in
    --all)
      run_sheets=true
      run_drive=true
      run_docs=true
      ;;
    --sheets)
      run_sheets=true
      ;;
    --drive)
      run_drive=true
      ;;
    --docs)
      run_docs=true
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Error: unknown flag '$arg'." >&2
      echo >&2
      usage >&2
      exit 1
      ;;
  esac
done

fail() { echo "Erreur : $1" >&2; exit 1; }

keys=(.secrets/*.json)
[[ -f "${keys[0]}" ]] || fail "aucune clé .json dans .secrets/"
[[ ${#keys[@]} -eq 1 ]] || fail "plusieurs fichiers .json dans .secrets/, n'en garder qu'un"
[[ -s .secrets/GOOGLE_DRIVE_FOLDER_ID ]] || fail ".secrets/GOOGLE_DRIVE_FOLDER_ID est absent ou vide"

GOOGLE_SERVICE_ACCOUNT_JSON="$(cat "${keys[0]}")"
GOOGLE_DRIVE_FOLDER_ID="$(tr -d '[:space:]' < .secrets/GOOGLE_DRIVE_FOLDER_ID)"
export GOOGLE_SERVICE_ACCOUNT_JSON GOOGLE_DRIVE_FOLDER_ID

connectors=.github/scripts/connectors

if [[ "$run_sheets" == true ]]; then
  echo "1/3 Google Sheets -> config/ and data/"
  node "$connectors/google-sheets/extract.js"
  rm -rf config data
  mv .cache/google-sheets/config config
  mv .cache/google-sheets/data data
fi

if [[ "$run_drive" == true ]]; then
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
fi

if [[ "$run_docs" == true ]]; then
  echo "3/3 Google Docs -> content/"
  GOOGLE_DRIVE_REPLACE_CONTENT=true node "$connectors/core/sync.mjs"
  if [[ -d .cache/google-drive-build-content/images ]]; then
    echo "    Copying images -> content/images/"
    rm -rf content/images
    cp -r .cache/google-drive-build-content/images content/images
  fi
fi
