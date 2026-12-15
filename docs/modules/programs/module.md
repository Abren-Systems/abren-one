# Programs Module

**App label:** `programs`
**Location:** `backend/src/abren_one/modules/programs/`
**Status:** Implemented

## Overview

The Programs module manages program delivery — the `Program` → `Project` → `ProjectActivity` hierarchy that structures an NGO's work from long-running initiatives down to specific activities. All records are organization-scoped.

## Principles

1. **Lifecycle-Governed Status**: Program, Project, and ProjectActivity statuses follow explicit transition rules enforced in `domain/policies.py`; invalid transitions are rejected.
2. **Organization Scoping**: Every record is organization-owned; every query is scoped to the active organization context, and cross-tenant access returns 404.
3. **Command/Query Separation**: State changes go through application commands; reads go through queries returning DTOs. Both require a verified `ExecutionContext`.
4. **Auditability**: Each state transition records an audit event with actor identity and correlation tracking.

## Models

| Model | Description |
|-------|-------------|
| `Program` | A long-running initiative that groups related projects under a strategic objective. |
| `Project` | A time-bound effort with defined deliverables, belonging to a program. |
| `ProjectActivity` | A specific task or work item within a project. Named `ProjectActivity` (not `Activity`) to disambiguate from activity logs — see [ADR-008](../../architecture/decisions/ADR-008-ubiquitous-language-and-naming-conventions.md). |

All models use UUID primary keys and include `created_at` / `updated_at` timestamps. All records are tenant-scoped (organization-owned).

## Value Objects & Enums (`domain/value_objects.py`)

- `ProgramStatus`: `planning`, `active`, `completed`, `archived`
- `ProjectStatus`: `planning`, `in_progress`, `completed`, `on_hold`
- `ProjectActivityStatus`: `pending`, `in_progress`, `completed`, `blocked`

## Domain Policies (`domain/policies.py`)

Pure-Python transition rules, independent of the ORM and transport layers:

- `can_transition_program_status`
- `can_transition_project_status`
- `can_transition_project_activity_status`

## Public Interface (`public.py`)

Other modules import **only** from this file.

- Commands: `create_program`, `update_program`, `create_project`, `update_project`, `create_project_activity`, `update_project_activity`
- Queries: `get_program`, `list_programs`, `get_project`, `list_projects`, `get_project_activity`, `list_project_activities`
- DTOs: `CreateProgramInput`/`CreateProgramResult`, `UpdateProgramInput`/`UpdateProgramResult`, `ProgramSummaryResult`, `GetProgramResult`, `CreateProjectInput`/`CreateProjectResult`, `UpdateProjectInput`/`UpdateProjectResult`, `ProjectSummaryResult`, `GetProjectResult`, `CreateProjectActivityInput`/`CreateProjectActivityResult`, `UpdateProjectActivityInput`/`UpdateProjectActivityResult`, `ProjectActivitySummaryResult`, `GetProjectActivityResult`
- Exceptions: `ProgramError`, `ProgramNotFoundError`, `ProjectNotFoundError`, `ProjectActivityNotFoundError`, `InvalidProgramTransitionError`, `InvalidProjectTransitionError`, `InvalidProjectActivityTransitionError`

## API (`interfaces/api/v1/`)

Mounted under `/api/v1/programs/`:

| Method | Path | View |
|--------|------|------|
| GET / POST | `/programs/` | `ProgramListCreateView` |
| GET / PATCH | `/programs/<program_id>/` | `ProgramDetailView` |
| GET / POST | `/programs/projects/` | `ProjectListCreateView` |
| GET / PATCH | `/programs/projects/<project_id>/` | `ProjectDetailView` |
| GET / POST | `/programs/project-activities/` | `ProjectActivityListCreateView` |
| GET / PATCH | `/programs/project-activities/<activity_id>/` | `ProjectActivityDetailView` |

## Cross-Module Dependencies

### This Module Depends On

| Module | Mechanism |
|--------|-----------|
| `organizations` | Reads organization context; all records scoped via string FK `"organizations.Organization"` (or `OrgOwnedMixin`). |
| `platform/identity` | User model for assignments and audit context. |
| `platform/common` | `ExecutionContext`, `TimestampMixin`, `OrgOwnedMixin`, typed exceptions. |

### Consumers of This Module

`procurement` (requisition creation) and `beneficiaries` (service delivery) consume `get_project_activity` and `ProjectActivityNotFoundError` from `public.py`.

## Internal Structure

```
modules/programs/
├── __init__.py
├── apps.py
├── admin.py
├── public.py
├── models/
│   ├── program.py
│   ├── project.py
│   └── project_activity.py
├── domain/
│   ├── policies.py
│   ├── exceptions.py
│   └── value_objects.py
├── application/
│   ├── exceptions.py
│   ├── commands/
│   │   ├── create_program.py
│   │   ├── update_program.py
│   │   ├── create_project.py
│   │   ├── update_project.py
│   │   ├── create_project_activity.py
│   │   └── update_project_activity.py
│   └── queries/
│       ├── get_program.py
│       ├── list_programs.py
│       ├── get_project.py
│       ├── list_projects.py
│       ├── get_project_activity.py
│       └── list_project_activities.py
├── infrastructure/
├── interfaces/
│   └── api/
│       └── v1/
│           ├── urls.py
│           ├── views.py
│           └── serializers.py
├── migrations/
└── tests/
    ├── unit/
    ├── integration/
    └── api/
```

## Architectural References

- Module classification and dependency direction: Architecture Contracts §2
- Public interface rules: Architecture Contracts §3
- ORM model conventions: Architecture Contracts §4
- Tenant and organization context: Architecture Contracts §5
- Command/query conventions: Architecture Contracts §6
- API boundary conventions: Architecture Contracts §7
- Authorization and audit: Architecture Contracts §8
