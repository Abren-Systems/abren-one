# Abren One — Agent Instructions

## Architecture

Abren One is a domain-oriented modular monolith. The architecture docs in `docs/architecture/` are derived from the approved Stage 0 Architecture Contracts. Read the architecture docs before making changes:

- [Architecture Overview](docs/architecture/architecture-overview.md)
- [Dependency Rules](docs/architecture/dependency-rules.md)
- [Module Map](docs/architecture/module-map.md)
- [Authorization Model](docs/architecture/authorization-model.md)
- [Transaction Model](docs/architecture/transaction-model.md)
- [Financial Architecture](docs/architecture/financial-architecture.md)
- [Data Ownership](docs/architecture/data-ownership.md)

## Critical Rules

1. **Module boundaries are enforced** — `import-linter` and architecture tests run in CI
2. **Cross-module imports go through `public.py`** — never import another module's internals
3. **Platform cannot depend on business modules** — dependency direction is enforced
4. **Business logic stays out of DRF views/serializers** — views delegate to application commands/queries
5. **Custom user model** — `AUTH_USER_MODEL = "identity.User"` is already configured
6. **No secrets in settings** — use environment variables

## Agent Identity

Agents work as the **`abren-one-agent` GitHub App**, never as a human admin. The App is
deliberately *not* a ruleset bypass actor, so whatever it does on `main` is bound by the
same rules as any contributor: a pull request is required, the required status checks
must pass, and force-push and branch deletion are blocked.

Assume the identity at the start of a session, before any GitHub operation:

```bash
source ~/.config/abren-one-agent/env.sh       # GH_APP_ID, GH_APP_PRIVATE_KEY, GH_CONFIG_DIR
eval "$(./scripts/agent-token.sh --export)"   # mint a 1-hour installation token
```

`GH_CONFIG_DIR` points `gh` at a throwaway config directory, so a session never reads the
human admin's credentials. The App installation is scoped to `Abren-Systems/abren-one` only.

## Backend Details

See [backend/AGENTS.md](backend/AGENTS.md) for Django-specific conventions.

## Tooling

The `Makefile` is the single command surface — local dev, agents, and CI all invoke the same verbs:

- `make check` — fast gates: `ruff` + `ty` (mirrors the pre-commit hooks)
- `make verify` — full CI-parity gates (lint, types, imports, tests, frontend, E2E)
- `make stack` — build and boot the prod-parity Docker stack locally and probe it

Underlying tools:

- **Package manager:** `uv` (never use pip directly)
- **Python:** 3.15 via uv
- **Linting:** `uv run ruff check .`
- **Type checking:** `uv run ty check`
- **Tests:** `uv run pytest`
- **Import contracts:** `uv run lint-imports`
