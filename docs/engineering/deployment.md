# Deployment & Cloud Release Guide

This document describes the continuous deployment, container image release pipeline, and production deployment protocols for Abren One.

---

## 1. Architecture Overview

Abren One employs a decoupled containerized deployment pattern:

```
                  ┌─────────────────────────────────────────────────────────┐
                  │                 Public Internet / Edge                  │
                  └───────────────────────────┬─────────────────────────────┘
                                              │ TLS (443 / 80)
                                              ▼
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ Frontend Container (abren-one-frontend)                                                   │
│ - Base: nginx:1.27-alpine                                                                 │
│ - Security: Non-root execution user (nginx, port 8080)                                    │
│ - Serves: Pre-compiled Vue 3 SPA + Vite hashed bundles (/assets/ with 1-yr cache)         │
│ - Reverse Proxies: /api/, /admin/, /health/, /ready/, /static/ to backend                 │
│ - Security Headers: X-Frame-Options, X-Content-Type-Options, Referrer-Policy              │
└─────────────────────────────────────────────┬─────────────────────────────────────────────┘
                                              │ HTTP (8000)
                                              ▼
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ Backend Container (abren-one-backend)                                                     │
│ - Base: python:3.15-slim (multi-stage via uv)                                            │
│ - Runtime: Gunicorn WSGI + WhiteNoise static assets                                       │
│ - Security: Non-root execution user (abren:abren, UID 10001)                              │
│ - Entrypoint: Socket check -> migrate -> collectstatic -> Gunicorn                        │
└─────────────────────────────────────────────┬─────────────────────────────────────────────┘
                                              │ PostgreSQL Wire Protocol (5432)
                                              ▼
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ Database (abren-one-db / Managed Cloud PostgreSQL 19+)                                   │
│ - Isolated internal network                                                               │
│ - Connection validation via pg_isready and /ready/ probe                                  │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Container Registry & Tagging Strategy

All production images are built by `.github/workflows/release.yml` and published to **GitHub Container Registry (GHCR)**:
- Backend: `ghcr.io/<owner>/abren-one-backend`
- Frontend: `ghcr.io/<owner>/abren-one-frontend`

### Tag Taxonomy

Images are published to GHCR on every push to `main` and on every version tag:

| Ref | Image tags | Environment | `latest` moves? |
| :--- | :--- | :--- | :--- |
| Push to `main` | `:main`, `:sha-<sha>` | Staging / continuous integration | No |
| Prerelease tag `v0.1.0-alpha.1` | `:0.1.0-alpha.1`, `:0.1` | Alpha / preview | No |
| Release tag `v0.1.0` | `:0.1.0`, `:0.1`, `:latest` | Production | Yes |

`latest` is applied only to non-prerelease semantic-version tags; branch pushes and prereleases never move it.

---

## 3. Zero-Downtime Deployment Protocol

Abren One follows the **Expand-and-Contract** pattern to achieve zero-downtime rolling updates without database deadlocks or broken client requests.

### Phase A: Pre-Deployment Schema Verification
1. Ensure all model changes have committed migrations:
   ```bash
   uv run python backend/manage.py makemigrations --check --dry-run
   ```
2. Verify backwards compatibility:
   - When adding fields, ensure they are nullable (`null=True`) or have database-level defaults.
   - Never rename or drop columns in the same release as code changes that stop using them (see `docs/engineering/migrations.md`).

### Phase B: Automated Release Cut

Releases are cut as **tags from `main`** — not branches. `main` is protected and already gated by CI, so `release.sh` runs the full gate suite locally, writes a single version into `pyproject.toml` and `frontend/package.json`, and creates the annotated tag.

```bash
# Prerelease (alpha / beta / rc)
make release VERSION=0.1.0-alpha.1

# Stable release
make release VERSION=0.1.0

# Push the release commit and tag to GitHub
git push origin main && git push origin v0.1.0-alpha.1
```

GitHub Actions then:

1. **verifies the tagged commit is an ancestor of `main`** (refuses to publish otherwise);
2. builds both images with Buildx layer caching and pushes them to GHCR;
3. creates a GitHub Release with generated notes — marked **prerelease** automatically when the tag contains a hyphen.

> **Prerequisite:** protect `main` (require a pull request and the CI `validate` check, block direct pushes). The release pipeline trusts `main` and does not re-run the test suite, so this protection is what guarantees released commits are green.

### Phase C: Production Rolling Update Sequence
On the production orchestrator (Docker Compose, ECS, Kubernetes, or Nomad):

1. **Pull New Images:**
   ```bash
   docker compose pull backend frontend
   ```

2. **Execute Database Migrations:**
   Run migrations as an isolated job before replacing web containers:
   ```bash
   docker compose run --rm backend python manage.py migrate --noinput
   ```

3. **Deploy New Backend Replicas:**
   Start the new backend containers and wait for the `/ready/` probe to return 200 OK:
   ```bash
   docker compose up -d --no-deps backend
   curl --fail http://localhost:8000/ready/
   ```

4. **Deploy New Frontend Replicas:**
   Start the new Nginx/frontend containers:
   ```bash
   docker compose up -d --no-deps frontend
   curl --fail http://localhost:8080/
   ```

---

## 4. Health Probes & Monitoring Contracts

Abren One provides dedicated HTTP probes for orchestrators:

| Endpoint | Probe Type | Checked Components | Expected Status |
| :--- | :--- | :--- | :--- |
| `/health/` | **Liveness** | Gunicorn process responsiveness | `200 OK` (`{"status": "ok"}`) |
| `/ready/` | **Readiness** | Active PostgreSQL connection (`SELECT 1`) | `200 OK` (`{"status": "ready"}`) or `503 Unavailable` |
| `/` | **SPA Delivery** | Nginx HTML delivery & cache headers | `200 OK` |

Orchestrator configuration recommendations:
- **Liveness probe:** Interval 15s, Timeout 3s, Failure threshold 3.
- **Readiness probe:** Interval 10s, Timeout 5s, Failure threshold 2.

---

## 5. Rollback Runbook

If a critical defect or regression is detected post-deployment:

### Scenario 1: Code / Asset Regression (No Schema Changes)
1. Point your deployment orchestrator back to the previous stable release tag:
   ```bash
   # Update container tag in .env or compose file
   BACKEND_TAG=v0.1.0
   FRONTEND_TAG=v0.1.0

   docker compose up -d
   ```
2. Verify system health via `/ready/`.

### Scenario 2: Rollback Involving Schema Migrations
1. Verify the migration to be reverted is reversible.
2. Target the specific migration rollback:
   ```bash
   docker compose run --rm backend python manage.py migrate <app_label> <target_migration_number>
   ```
3. Restart containers with the previous image tags.

---

## 6. Security & Environment Checklist

Before activating production traffic, ensure the following environment variables are securely injected:

| Variable | Recommended Production Setting | Description |
| :--- | :--- | :--- |
| `DEBUG` | `False` | Disables debug stacktraces and Django debug toolbar |
| `DJANGO_SECRET_KEY` | *(64-char crypto string)* | Secret for sessions and CSRF signing |
| `ALLOWED_HOSTS` | `abren.org,app.abren.org` | Restricts valid HTTP Host headers |
| `CSRF_TRUSTED_ORIGINS` | `https://app.abren.org` | Permitted origins for state-modifying requests |
| `SECURE_SSL_REDIRECT` | `True` | Forces HTTPS redirection behind TLS termination |
| `SESSION_COOKIE_SECURE`| `True` | Restricts session cookie transmission to HTTPS |
| `CSRF_COOKIE_SECURE`   | `True` | Restricts CSRF cookie transmission to HTTPS |
| `DATABASE_HOST` | `db` or managed RDS/Cloud SQL | PostgreSQL 19+ endpoint |
| `DATABASE_PASSWORD` | *(Secure DB password)* | Credentials for PostgreSQL user |
| `DATABASE_CONNECT_TIMEOUT` | `10` | Seconds before PostgreSQL connection attempts time out |
| `DJANGO_LOG_LEVEL` | `INFO` | Structured console log verbosity (`INFO`, `WARNING`, `ERROR`) |

> **Fail-closed startup checks:** When `SECURE_SSL_REDIRECT=True` (production HTTPS mode), `config.settings.production` rejects placeholder or short (<32-character) `DJANGO_SECRET_KEY` values and known default `DATABASE_PASSWORD` strings. OpenAPI endpoints (`/api/schema/`, `/api/docs/`, `/api/redoc/`) also require an authenticated session under `config.settings.production`.
