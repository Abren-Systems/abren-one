#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Abren One — Local Validation Pipeline
# Runs the identical gates executed by CI.
# ==============================================================================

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
uv check --no-sync --preview-features check-command

echo "==> 7. Import linter"
uv run lint-imports

echo "==> 8. Pytest test suite"
uv run pytest

echo "==> 9. OpenAPI TypeScript types sync check"
./scripts/generate_api_types.sh --check

echo "==> 10. Frontend lint (Oxlint + ESLint Vue SFC)"
(cd frontend && pnpm run lint)

echo "==> 11. Frontend unit tests"
(cd frontend && pnpm test)

echo "==> 12. Frontend build"
(cd frontend && pnpm run build)

echo "==> 13. Frontend E2E tests"
(cd frontend && PLAYWRIGHT_PORT="${PLAYWRIGHT_PORT:-15174}" pnpm run test:e2e)

echo "==> 14. Live-backend E2E smoke tests"
./scripts/run_live_e2e.sh

echo "=============================================================================="
echo " All 14 validation gates passed successfully! "
echo "=============================================================================="
