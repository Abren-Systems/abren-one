#!/usr/bin/env bash
set -euo pipefail

# Generate (or verify with --check) frontend TypeScript types from the backend OpenAPI schema.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
TARGET_FILE="$REPO_ROOT/frontend/src/types/openapi.d.ts"

TMP_SCHEMA="$(mktemp "${TMPDIR:-/tmp}/abren_openapi_XXXXXX.json")"
TMP_TS="$(mktemp "${TMPDIR:-/tmp}/abren_openapi_XXXXXX.d.ts")"
trap 'rm -f "$TMP_SCHEMA" "$TMP_TS"' EXIT

cd "$REPO_ROOT"
uv run python backend/manage.py spectacular --settings=config.settings.test --format openapi-json --file "$TMP_SCHEMA"
(cd "$REPO_ROOT/frontend" && pnpm exec openapi-typescript "$TMP_SCHEMA" --default-non-nullable false -o "$TMP_TS" >/dev/null)

if [[ "${1:-}" == "--check" ]]; then
  if [[ ! -f "$TARGET_FILE" ]] || ! cmp -s "$TARGET_FILE" "$TMP_TS"; then
    echo "ERROR: frontend/src/types/openapi.d.ts is out of sync with backend OpenAPI schema."
    echo "Run: ./scripts/generate_api_types.sh"
    exit 1
  fi
  echo "OpenAPI TypeScript types are up to date."
else
  cp "$TMP_TS" "$TARGET_FILE"
  echo "Updated $TARGET_FILE"
fi
