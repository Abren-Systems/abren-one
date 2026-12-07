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

echo "==> 3. Ruff linter"
uv run ruff check .

echo "==> 4. Ruff format check"
uv run ruff format --check .

echo "==> 5. ty type check"
uv check --no-sync --preview-features check-command

echo "==> 6. Import linter"
uv run lint-imports

echo "==> 7. Pytest test suite"
uv run pytest

echo "==> 8. Frontend unit tests"
(cd frontend && pnpm test)

echo "==> 9. Frontend build"
(cd frontend && pnpm run build)

echo "==> 10. Frontend E2E tests"
(cd frontend && pnpm run test:e2e)

echo "=============================================================================="
echo " All 10 validation gates passed successfully! "
echo "=============================================================================="
