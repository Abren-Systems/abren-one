# Organizations Module

**App label:** `organizations`
**Location:** `backend/src/abren_one/modules/organizations/`
**Status:** Implemented — Organization, Branch, Department, and Membership are live.

---

## Purpose

Manages organizational structure — Organization, Branch, Department, and Membership records and workflows. This is the foundational business module that all tenant-scoped modules depend on for organizational context.

## Owned Models

| Model | Description |
| ------- | ------------- |
| `Organization` | Top-level tenant entity. All tenant-scoped records ultimately belong to an organization. Holds organization-wide financial settings (see below). |
| `Branch` | Physical or logical subdivision of an organization (e.g., regional office). |
| `Department` | Functional grouping within an organization or branch. |
| `Membership` | Connects a User (from `platform/identity`) to an Organization with role and status. |

All models use UUID primary keys and include `created_at` / `updated_at` timestamps per the architecture conventions (§4.1).

## Public Interface

**File:** `public.py`

Other modules import **only** from this file. Cross-module ForeignKeys use string references (`"organizations.Organization"`), not direct model imports.

### Exports

| Export | Type | Description |
| -------- | ------ | ------------- |
| `get_organization` | Query | Retrieve an organization by ID. Returns `GetOrganizationResult`. |
| `GetOrganizationResult` | DTO | Frozen dataclass with `id`, `name`, `slug`, `status`, `is_active`, `base_currency`, `fiscal_year_start_month`, `fiscal_year_start_day`. |
| `get_user_membership` | Query | Look up a user's membership in a specific organization. Returns `MembershipResult`. |
| `MembershipResult` | DTO | Frozen dataclass with membership status, role, and branch access details. |
| `list_user_organizations` | Query | List the organizations a user belongs to. Returns `UserOrganizationResult` DTOs. |
| `get_department` | Query | Retrieve a department by ID. Returns `GetDepartmentResult`. |
| `list_branches` / `list_departments` / `list_members` | Queries | Tenant-scoped listings returning summary DTOs (`BranchSummaryResult`, `DepartmentSummaryResult`, `MemberSummaryResult`). |
| `create_organization` / `create_branch` / `create_department` | Commands | Provision an organization, branch, or department. |
| `add_member` | Command | Add a member (user) to an organization. |
| `activate_membership` / `suspend_membership` / `revoke_membership` | Commands | Membership lifecycle transitions. |
| Domain errors | Exceptions | `OrganizationError`, `OrganizationNotFoundError`, `BranchNotFoundError`, `DepartmentNotFoundError`, `MembershipNotFoundError`, `CannotRevokeLastOwnerError`. |

```python
# public.py — exported names
__all__ = [
    "AddMemberInput",
    "AddMemberResult",
    "BranchNotFoundError",
    "BranchSummaryResult",
    "CannotRevokeLastOwnerError",
    "CreateBranchInput",
    "CreateBranchResult",
    "CreateDepartmentInput",
    "CreateDepartmentResult",
    "CreateOrganizationInput",
    "CreateOrganizationResult",
    "DepartmentNotFoundError",
    "DepartmentSummaryResult",
    "GetDepartmentResult",
    "GetOrganizationResult",
    "MemberSummaryResult",
    "MembershipNotFoundError",
    "MembershipResult",
    "OrganizationError",
    "OrganizationNotFoundError",
    "UserOrganizationResult",
    "add_member",
    "create_branch",
    "create_department",
    "create_organization",
    "get_department",
    "get_organization",
    "get_user_membership",
    "list_branches",
    "list_departments",
    "list_members",
    "list_user_organizations",
]
```

## Cross-Module Relationships

### Consumers (modules that depend on Organizations)

| Module | How It Depends | Mechanism |
| -------- | --------------- | ----------- |
| **Programs** | Reads org context; FK to `Organization` | `public.py` queries + string FK `"organizations.Organization"` |
| **Tenancy** (platform) | Resolves active org context, verifies membership | `public.py` queries |
| **Authorization** (platform) | Reads membership roles for permission evaluation | `public.py` queries |

### Inbound Cross-Module ForeignKeys

Other modules reference Organization via string FK:

```python
# In another module's model
organization = models.ForeignKey(
    "organizations.Organization",
    on_delete=models.PROTECT,
    related_name="+",
)
```

This is the canonical pattern. The `OrgOwnedMixin` in `platform/common/models.py` provides this field for tenant-scoped records.

## Key Domain Concepts

### Organization Lifecycle

```
Provisioning → Active → Suspended → (Reactivated | Archived)
```

- **Provisioning** is an explicit, secure path — no pre-existing organization context is required (tenancy invariants 1 and 5 only; see §5.3).
- **Activation** enables normal operations.
- **Suspension** freezes all operations while preserving data.

### Organization Financial Settings

Organization-wide defaults applied across all tenant-scoped modules. Both are
set at provisioning and are used only as a fallback — a record with an explicit
value keeps that value.

| Field | Default | Meaning |
| ------- | ------- | ------- |
| `base_currency` | `ETB` | Default/base ISO 4217 currency. Never a conversion engine; totals are grouped by currency. |
| `fiscal_year_start_month` | `7` | Fiscal-year start month (Ethiopian fiscal year). |
| `fiscal_year_start_day` | `8` | Fiscal-year start day (Hamle 1 = 8 July). |

See [ADR-007](../../architecture/decisions/ADR-007-organization-base-currency-and-fiscal-calendar.md).

### Membership Lifecycle

```
Invitation → Active → Suspended → Revoked
                ↑         │
                └─────────┘  (Reactivation)
```

- **Invitation:** A user is invited to join an organization.
- **Activation:** The membership becomes effective; the user can operate within the organization.
- **Suspension:** Temporarily disables access without revoking the relationship.
- **Revocation:** Permanently ends the membership.

### Branch / Department Structure

- Branches are subdivisions of an Organization (physical or logical).
- Departments are functional groupings within an Organization or Branch.
- Branch access is part of the membership context, enforced by the Organizations module with support from the Authorization platform.

### Representative Role Management

- Organization members may hold representative roles.
- Role assignment and management is owned by this module.
- Permission evaluation based on roles is delegated to `platform/authorization`.

## Dependencies

| Dependency | Type | What Is Used |
|------------|------|--------------|
| `platform/identity` | Platform | `User` model — the global identity that memberships connect to organizations |
| `platform/common` | Platform | `ExecutionContext`, `TimestampMixin`, `OrgOwnedMixin`, typed exceptions |

## Boundary — What This Module Does NOT Own

| Concept | Owned By |
| --------- | ---------- |
| User accounts and authentication | `platform/identity` |
| Tenant resolution (active org context) | `platform/tenancy` |
| Permission evaluation (role → allowed actions) | `platform/authorization` |
| Audit event persistence | `platform/audit` |
| Program/project/activity records | `modules/programs` |

## Internal Structure

``` txt
modules/organizations/
├── __init__.py
├── apps.py
├── admin.py
├── public.py
│
├── models/
│   ├── __init__.py
│   ├── organization.py
│   ├── branch.py
│   ├── department.py
│   └── membership.py
│
├── domain/
│   ├── __init__.py
│   ├── policies.py          # Membership eligibility, org lifecycle rules
│   ├── exceptions.py        # Domain-specific exceptions
│   └── value_objects.py     # Status enums, role types, financial defaults
│
├── application/
│   ├── commands/
│   │   ├── create_organization.py
│   │   ├── create_branch.py
│   │   ├── create_department.py
│   │   ├── add_member.py
│   │   ├── activate_membership.py
│   │   ├── suspend_membership.py
│   │   └── revoke_membership.py
│   └── queries/
│       ├── get_organization.py
│       ├── get_membership.py
│       ├── get_department.py
│       ├── list_branches.py
│       ├── list_departments.py
│       ├── list_members.py
│       └── list_user_organizations.py
│
├── infrastructure/
│   └── verifier.py
│
├── interfaces/
│   └── api/
│       └── v1/
│           ├── urls.py
│           ├── views.py
│           ├── serializers.py
│           └── permissions.py
│
├── migrations/
│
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
