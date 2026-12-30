#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Abren One — Verification Gate Runner
#
# Single source of truth for every quality gate. Local dev, AI agents, CI, and
# the release pipeline all invoke this script, so the gate list is defined once
# here and can never drift between environments.
#
# Usage:
#   ./scripts/verify.sh fast      ruff + ty                                       (seconds)
#   ./scripts/verify.sh postgres  PostgreSQL lane (row locking + DB triggers)     (seconds)
#   ./scripts/verify.sh full      all Python + frontend gates (CI parity)         (minutes)
#   ./scripts/verify.sh stack     build images, boot the stack, probe endpoints   (Docker)
#
# The `full` suite includes the PostgreSQL lane, so it requires the development
# database (`make dev`) in addition to Node.js and Docker.
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

MODE="${1:-full}"

# ------------------------------------------------------------------------------
# fast — the pre-commit subset (no Node.js required)
# ------------------------------------------------------------------------------
run_fast() {
  echo "==> 1. Ruff linter"
  uv run ruff check .
  echo "==> 2. Ruff format check"
  uv run ruff format --check .
  echo "==> 3. ty type check"
  uv run ty check
  echo "==> fast gates passed."
}

# ------------------------------------------------------------------------------
# postgres — the PostgreSQL-only lane
#
# SQLite treats `select_for_update` as a no-op and has no procedural triggers,
# so the ledger's row-locking and immutability guarantees can only be proven on
# a real PostgreSQL. Marked tests carry `concurrency` or `postgres`.
# ------------------------------------------------------------------------------
run_postgres() {
  echo "==> PostgreSQL lane"
  uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
  echo "==> postgres lane passed."
}

# ------------------------------------------------------------------------------
# full — the CI-parity suite
# ------------------------------------------------------------------------------
run_full() {
  echo "==> 1. Django system check"
  uv run python backend/manage.py check --settings=config.settings.test
  echo "==> 2. OpenAPI schema validation"
  uv run python backend/manage.py spectacular --settings=config.settings.test --validate --fail-on-warn --file /dev/null
  echo "==> 3. Database migrations sync check"
  uv run python backend/manage.py makemigrations --check --dry-run
  echo "==> 4. Ruff linter"
  uv run ruff check .
  echo "==> 5. Ruff format check"
  uv run ruff format --check .
  echo "==> 6. ty type check"
  uv run ty check
  echo "==> 7. Import linter"
  uv run lint-imports
  echo "==> 8. Pytest test suite + coverage"
  # Ratchet: fails if coverage drops below the floor. Raise as tests are added.
  uv run pytest --cov=abren_one --cov-report=term-missing --cov-fail-under=96
  echo "==> 9. PostgreSQL lane (row locking + immutability triggers)"
  uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
  echo "==> 10. OpenAPI TypeScript types sync check"
  ./scripts/generate_api_types.sh --check
  echo "==> 11. Frontend lint (Oxlint + ESLint Vue SFC)"
  (cd frontend && pnpm run lint)
  echo "==> 12. Frontend unit tests + coverage"
  # Ratchet: fails if frontend coverage drops below the thresholds in frontend/vite.config.ts.
  (cd frontend && pnpm run test:coverage)
  echo "==> 13. Frontend build"
  (cd frontend && pnpm run build)
  echo "==> 14. Frontend E2E tests"
  (cd frontend && PLAYWRIGHT_PORT="${PLAYWRIGHT_PORT:-15174}" pnpm run test:e2e)
  echo "==> 15. Live-backend E2E smoke tests"
  ./scripts/run_live_e2e.sh
  echo "==> 16. Dependency vulnerability audits"
  uv --preview-features audit-command audit --frozen
  (cd frontend && pnpm audit --prod --audit-level=moderate && pnpm audit --audit-level=high)
  echo "=============================================================================="
  echo " All 16 gates passed successfully!"
  echo "=============================================================================="
}

# ------------------------------------------------------------------------------
# stack — mirrors the CI docker-build job (prod-parity compose, no dev overlay)
# ------------------------------------------------------------------------------
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-abren-one-preflight}"
PREFLIGHT_PORT="${PREFLIGHT_PORT:-18080}"
export PORT="$PREFLIGHT_PORT"

# Pin the base compose file so the local dev overlay is never applied here.
COMPOSE=(docker compose -f docker-compose.yml)

stack_compose() { "${COMPOSE[@]}" "$@"; }

svc_health() {
  local cid
  cid="$(stack_compose ps -q "$1" 2>/dev/null || true)"
  if [[ -z "$cid" ]]; then
    echo "starting"
  else
    docker inspect -f '{{.State.Health.Status}}' "$cid" 2>/dev/null || echo "starting"
  fi
}

teardown() {
  echo "==> Tearing down preflight stack (project: $COMPOSE_PROJECT_NAME)..."
  stack_compose down -v >/dev/null 2>&1 || true
}

run_stack() {
  echo "==> 1. Validate compose configuration"
  stack_compose config >/dev/null

  trap teardown EXIT

  echo "==> 2. Build and start full stack (project: $COMPOSE_PROJECT_NAME, port: $PREFLIGHT_PORT)"
  stack_compose up -d --build

  echo "==> 3. Wait for services to become healthy..."
  local healthy=false
  for i in $(seq 1 30); do
    local db_health be_health fe_health
    db_health="$(svc_health db)"
    be_health="$(svc_health backend)"
    fe_health="$(svc_health frontend)"
    echo "Health status ($i/30): db=$db_health, backend=$be_health, frontend=$fe_health"
    if [[ "$db_health" = healthy && "$be_health" = healthy && "$fe_health" = healthy ]]; then
      healthy=true
      echo "==> All services report healthy!"
      break
    fi
    sleep 3
  done

  if [[ "$healthy" != true ]]; then
    echo "Stack did not become healthy in time. Recent logs:" >&2
    stack_compose logs --tail=50 >&2 || true
    exit 1
  fi

  echo "==> 4. Frontend SPA root probe"
  local root_headers health_headers
  root_headers="$(curl --fail -sS -I "http://localhost:${PREFLIGHT_PORT}/")"
  echo "$root_headers" | grep -q "200 OK"
  echo "$root_headers" | grep -qi "Cache-Control: no-cache, no-store, must-revalidate"
  echo "$root_headers" | grep -qi "X-Frame-Options: SAMEORIGIN"
  echo "==> 5. Liveness probe (/health/)"
  health_headers="$(curl --fail -sS -i "http://localhost:${PREFLIGHT_PORT}/health/")"
  echo "$health_headers" | grep -q '"status": "ok"'
  [[ "$(echo "$health_headers" | grep -ci "^X-Frame-Options:")" -eq 1 ]]
  echo "==> 6. Readiness probe (/ready/)"
  curl --fail -sS "http://localhost:${PREFLIGHT_PORT}/ready/" | grep -q '"status": "ready"'
  echo "=============================================================================="
  echo " Stack pre-flight passed (http://localhost:${PREFLIGHT_PORT})."
  echo "=============================================================================="
}

case "$MODE" in
  fast) run_fast ;;
  postgres) run_postgres ;;
  full) run_full ;;
  stack) run_stack ;;
  *)
    echo "Unknown mode: '$MODE'. Use: fast | postgres | full | stack" >&2
    exit 1
    ;;
esac
