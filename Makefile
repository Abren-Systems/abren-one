# Abren One — the single command surface.
#
# Local dev, AI agents, and CI all invoke these verbs. The real logic lives in
# scripts/ so your laptop and GitHub Actions run the exact same gates.

SHELL := /bin/bash

COMPOSE_DEV := docker compose -f docker-compose.yml -f docker-compose.dev.yml

.DEFAULT_GOAL := help

.PHONY: help setup dev check verify test-postgres stack release clean

help: ## List available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

setup: ## Install backend (uv) and frontend (pnpm) dependencies
	uv sync
	cd frontend && pnpm install

dev: ## Start the local development database (PostgreSQL) in the background
	$(COMPOSE_DEV) up -d db

check: ## Fast local gates: ruff + ty (pre-commit)
	./scripts/verify.sh fast

verify: ## Full CI-parity gates (lint, types, imports, tests, frontend, E2E)
	./scripts/verify.sh full

test-postgres: ## PostgreSQL concurrency lane (row-level locking; requires `make dev`)
	./scripts/verify.sh postgres

stack: ## Pre-flight the release stack locally (build images, boot, probe)
	./scripts/verify.sh stack

release: ## Cut a release tag: make release VERSION=0.1.0-alpha.1
	@if [ -z "$(VERSION)" ]; then echo "Usage: make release VERSION=0.1.0-alpha.1"; exit 1; fi
	./scripts/release.sh $(VERSION)

clean: ## Remove local containers and volumes
	$(COMPOSE_DEV) down -v
