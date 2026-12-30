# Abren One

**NGO Operating System** — A domain-oriented modular monolith built with Django.

## Tech Stack

| Component | Version |
|-----------|---------|
| Python | 3.15 |
| Django | 6.1.4 |
| Django REST Framework | 3.18.3 |
| PostgreSQL | 19+ |
| Vue 3 + TypeScript | Vue 3.5 / TS 6.0 / Vite 8 (frontend) |
| uv & pnpm | Package management |

## Quick Start

```bash
# Clone and install (backend + frontend)
git clone <repo-url> && cd abren-one
make setup

# Local gates — the same verbs CI uses
make dev          # start local PostgreSQL 19 container
make check        # fast: ruff + ty
make test-postgres # PostgreSQL lane (row locking + DB triggers)
make verify       # full CI parity (15 gates)
make stack        # pre-flight the release stack with Docker and probe it

# Or run individual checks
uv run python backend/manage.py check --settings=config.settings.local
uv run pytest
uv run lint-imports
uv run ruff check .
uv run ruff format .
uv run ty check
(cd frontend && pnpm run lint && pnpm test && pnpm run build)
```

## Architecture

Abren One is a **domain-oriented modular monolith** with explicit module boundaries, vertical-slice implementation patterns, and automated architecture enforcement.

See [docs/architecture/](docs/architecture/) for the full specification.

## Repository Structure

```
abren-one/
├── backend/          # Django application
│   ├── config/       # Django settings and URL configuration
│   └── src/
│       └── abren_one/
│           ├── platform/    # Cross-cutting infrastructure
│           ├── modules/     # Business domain capabilities
│           └── integrations/ # External system adapters
├── frontend/         # Vue 3 + TypeScript
├── docs/             # Architecture, engineering, recipes
├── engineering/      # Standards, agent task artifacts
└── infra/            # Deployment configuration
```
