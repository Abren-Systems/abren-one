#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Abren One — Live-Backend E2E Smoke Runner
# Boots an isolated Django runserver + temp SQLite DB, runs Playwright against
# the real Vite proxy & DRF API (no network mocks), and cleans up on exit.
# ==============================================================================

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

TMP_DIR="$(mktemp -d)"
BE_PORT="${E2E_BE_PORT:-18000}"
FE_PORT="${PLAYWRIGHT_PORT:-15173}"
BE_LOG="$TMP_DIR/django.log"
BE_PID=""

cleanup() {
  local exit_code=$?
  if [[ -n "$BE_PID" ]] && kill -0 "$BE_PID" 2>/dev/null; then
    kill "$BE_PID" 2>/dev/null || true
    wait "$BE_PID" 2>/dev/null || true
  fi
  if [[ $exit_code -ne 0 && -f "$BE_LOG" ]]; then
    echo "--- Django live E2E server log ---" >&2
    cat "$BE_LOG" >&2
  fi
  rm -rf "$TMP_DIR"
  exit $exit_code
}
trap cleanup EXIT

export DJANGO_SETTINGS_MODULE="config.settings.e2e"
export E2E_DB_PATH="$TMP_DIR/e2e.sqlite3"
export PLAYWRIGHT_PORT="$FE_PORT"

echo "==> Preparing isolated live E2E database..."
uv run python backend/manage.py migrate --noinput >/dev/null
uv run python scripts/seed_live_e2e.py

echo "==> Starting Django backend on 127.0.0.1:${BE_PORT}..."
uv run python backend/manage.py runserver "127.0.0.1:${BE_PORT}" --noreload --insecure >"$BE_LOG" 2>&1 &
BE_PID=$!

for _ in $(seq 1 40); do
  if curl -sf "http://127.0.0.1:${BE_PORT}/health/" >/dev/null; then
    break
  fi
  if ! kill -0 "$BE_PID" 2>/dev/null; then
    echo "Django live E2E server exited prematurely." >&2
    exit 1
  fi
  sleep 0.25
done

if ! curl -sf "http://127.0.0.1:${BE_PORT}/health/" >/dev/null; then
  echo "Timed out waiting for Django /health/ endpoint." >&2
  exit 1
fi

echo "==> Running Playwright live E2E smoke tests (FE port ${FE_PORT} -> BE port ${BE_PORT})..."
(
  cd frontend
  PLAYWRIGHT_PORT="$FE_PORT" \
  VITE_API_TARGET="http://127.0.0.1:${BE_PORT}" \
  pnpm exec playwright test -c playwright.live.config.ts "$@"
)
