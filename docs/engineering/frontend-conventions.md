# Frontend Conventions

> **Status:** Active & Implemented — Vue 3 + TypeScript SPA with Vite, Pinia, Vue Router, Nuxt UI, and Tailwind CSS.

---

## Technology Stack

| Technology | Version | Purpose |
|---|---|---|
| Vue 3 | `^3.5` | UI framework (`<script setup lang="ts">` Composition API only) |
| TypeScript | `^6.0` | Static type system (`vue-tsc -b` for templates & `.ts`) |
| Vite | `^8.4` | Dev server, proxy (`/api`), and production bundler |
| Pinia | `^4.1` | Global state stores (`auth`, `tenant`, `lookups`, `toast`) |
| Vue Router | `^5.7` | Client-side routing and auth/navigation guards |
| Nuxt UI / Tailwind CSS | `^4.13` / `^4.3` | Design tokens, layout primitives, and component styling |
| Oxlint + `oxlint-tsgolint` | `^1.97` / `^7.0` | Type-aware JS/TS & `<script setup>` linting |
| ESLint + `eslint-plugin-vue` | `^10.17` / `^10.13` | Vue SFC `<template>` and Composition API linting (`eslint-plugin-oxlint` prevents overlap) |
| Vitest + Playwright | `^5.1` / `^1.66` | Unit tests, mocked browser E2E, and live-backend smoke E2E |

## Project Structure

The frontend lives in `/frontend/` with its own `package.json`, `.oxlintrc.json`, and `eslint.config.mjs`:

```
frontend/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── eslint.config.mjs
├── .oxlintrc.json
├── playwright.config.ts
├── playwright.live.config.ts
├── e2e/                    # Mocked Playwright browser suites (route interception)
├── e2e-live/               # Live-backend Playwright smoke suite (Django + Vite proxy)
└── src/
    ├── App.vue
    ├── main.ts
    ├── api/                # Shared HTTP/CSRF client & domain API modules
    ├── components/         # Common and module-scoped SFCs + colocated *.spec.ts
    ├── composables/        # Reusable stateful logic, permissions, pagination + *.spec.ts
    ├── router/             # Route definitions, breadcrumbs, auth guards + *.spec.ts
    ├── stores/             # Pinia stores (auth, tenant, lookups, toast) + *.spec.ts
    ├── test/               # Shared Vitest setup
    ├── types/              # OpenAPI generated schema (openapi.d.ts) + domain TS types
    └── views/              # Route views (including /account) + colocated *.spec.ts
```

## API Communication & Contracts

### Authentication & Self-Service

The frontend uses **Django session authentication with CSRF protection** (same-origin deployment, no JWT):

- `client.ts` retrieves CSRF tokens via `/api/v1/auth/csrf/` and attaches `X-CSRFToken` on mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- `useAuthStore` exposes `login`, `logout`, `fetchCurrentUser`, `updateProfile` (`PATCH /api/v1/auth/me/`), and `changePassword` (`POST /api/v1/auth/password/change/`), surfaced in UI at `/account` (`AccountView.vue`).

### Tenant Context

Every tenant-scoped API request includes the `X-Organization-ID` header derived from `useTenantStore`:

```typescript
const response = await fetch("/api/v1/programs/", {
  headers: {
    "X-Organization-ID": activeOrganizationId,
    "X-CSRFToken": csrfToken,
  },
});
```

### OpenAPI Type Sync

API request, response, and query parameter types are generated from DRF Spectacular into `src/types/openapi.d.ts` via helper types in `src/types/api.ts`:

```bash
./scripts/generate_api_types.sh         # Regenerate src/types/openapi.d.ts from backend schema
./scripts/generate_api_types.sh --check # Verify schema & TS types match (CI Gate 10)
```

## Code Quality, Linting & Testing

- **Complementary Linting (`pnpm run lint`):**
  - `oxlint --type-aware --deny-warnings .` checks `.ts`/`.mjs` and Vue `<script>` blocks (including `no-floating-promises`, `no-explicit-any`, Vitest rules).
  - `eslint "**/*.vue" --max-warnings=0` runs `eslint-plugin-vue` (`flat/recommended-error`) over `.vue` SFCs with `eslint-plugin-oxlint` disabling overlapping JS/TS rules.
- **Type Checking (`pnpm run typecheck`):** `vue-tsc -b` validates both `.ts` files and Vue `<template>` bindings.
- **Unit Tests (`pnpm test`):** Colocated `*.spec.ts` files run with Vitest (`happy-dom`) alongside every view, composable, store, and key component.
- **Browser E2E (`pnpm run test:e2e` / `./scripts/run_live_e2e.sh`):** Mocked Playwright tests run in `e2e/`, and full-stack Playwright smoke tests against an isolated live Django server run in `e2e-live/`.
- **Accessibility:** Modals use native `<dialog>` elements (`ModalDialog.vue`), semantic `<button type="button">` actions (avoiding `<a href="#">`), and visible focus/ARIA labels per [Accessibility Standards](accessibility.md).
