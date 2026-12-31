# Testing Strategy

## Test Organization

```
backend/tests/                    # Cross-cutting tests
├── architecture/                 # Import + structure enforcement
├── integration/                  # Cross-module integration
└── functional/                   # End-to-end API

modules/<name>/tests/             # Module-specific tests
├── unit/                         # Pure business logic, no DB
├── integration/                  # With DB, single module
└── api/                          # HTTP endpoint tests
```

## What Each Test Type May Use

| Type | May Use | Must Not Use |
| ------ | --------- | -------------- |
| Unit (domain) | Plain Python | Database, HTTP, external services |
| Unit (application) | `@transaction.atomic`, test DB | HTTP, DRF |
| Integration | Django test client | External services (mock) |
| API | DRF test client | Direct model manipulation for assertions |
| Architecture | `ast`, `pathlib`, `importlib` | Production code paths |

## Architecture Tests

- Run without Django: `uv run pytest backend/tests/architecture/ -p no:django`
- Enforce module boundaries via AST import analysis
- Verify structural conventions via filesystem inspection
- Every import-linter contract has a test proving it rejects invalid imports

## Running Tests

```bash
uv run pytest                                              # All tests
uv run pytest --cov=abren_one --cov-report=term-missing    # All tests with coverage
uv run pytest backend/tests/architecture/ -p no:django     # Architecture only
uv run pytest backend/src/abren_one/modules/organizations/ # One module
uv run lint-imports                                        # Import contracts
```

## Coverage

Coverage is measured over the production package only — migrations and test
modules are omitted (see `[tool.coverage.run]` in `pyproject.toml`), and branch
coverage is on so untested error/negative paths are visible. The `verify.sh full`
gate (gate 8) runs pytest with coverage on every CI/build and enforces a floor
(`--cov-fail-under=96`). Raise the floor as coverage grows.

## PostgreSQL Concurrency & Trigger Lane

Ledger immutability triggers and row-locking (`select_for_update`) semantics differ between SQLite and PostgreSQL. Real-DB invariants are verified in a dedicated PostgreSQL suite (gate 9 of `verify.sh full`, or standalone via `make dev && make test-postgres`):

```bash
make dev
make test-postgres
```

## Frontend, E2E & Dependency Security Gates

Frontend, E2E, and supply-chain verification run automatically inside `make verify` (`./scripts/verify.sh full`, gates 11–16):

- **Static Linting & Type Checking (Gates 11 & 13):** `cd frontend && pnpm run lint && pnpm run build` (runs `oxlint --type-aware`, `eslint` Vue SFC rules, `vue-tsc -b`, and Vite production build).
- **Vitest Unit & Component Specs (Gate 12):** Colocated `frontend/src/**/*.spec.ts` suites running under `happy-dom` (`cd frontend && pnpm test`, or `pnpm run test:coverage` in Gate 12) covering API client behavior, Pinia stores, composables, UI components, and every route view. Coverage is measured with `@vitest/coverage-v8` and enforced by ratchet thresholds in `frontend/vite.config.ts` (currently 85% statements / 87% branches / 73% functions / 87% lines). Raise the thresholds as coverage grows.
- **Playwright Mocked E2E (Gate 14):** `frontend/e2e/*.spec.ts` exercises workflows with deterministic API route interception (`cd frontend && pnpm run test:e2e`).
- **Live-Backend E2E Smoke Suite (Gate 15):** `frontend/e2e-live/smoke.spec.ts` boots an isolated Django server (`./scripts/run_live_e2e.sh`) and verifies real session+CSRF auth, multi-tenant switching, RBAC enforcement, and full-stack CRUD/ledger flows without mocks.
- **Dependency Vulnerability Audits (Gate 16):** `./scripts/verify.sh full` runs `uv --preview-features audit-command audit --frozen` on Python dependencies plus `pnpm audit --prod --audit-level=moderate` and `pnpm audit --audit-level=high` on frontend packages.
