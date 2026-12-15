from enum import StrEnum

# Organization-level default/base currency used when a caller does not supply an
# explicit currency. Transaction records still carry their own explicit currency.
DEFAULT_BASE_CURRENCY = "ETB"

# Organization-level fiscal calendar. Abren One targets Ethiopian NGOs, whose
# fiscal year runs Hamle 1 -> Sene 30 (8 July -> 7 July in the Gregorian
# calendar). Organizations may override the start month/day.
DEFAULT_FISCAL_YEAR_START_MONTH = 7
DEFAULT_FISCAL_YEAR_START_DAY = 8


class OrganizationStatus(StrEnum):
    """Lifecycle statuses for an organization (§5.2)."""

    PROVISIONING = "provisioning"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    ARCHIVED = "archived"


class MembershipStatus(StrEnum):
    """Lifecycle statuses for a user's membership in an organization (§5.2)."""

    INVITED = "invited"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    REVOKED = "revoked"


class MembershipRole(StrEnum):
    """Roles a member can hold within an organization."""

    OWNER = "owner"
    ADMIN = "admin"
    STAFF = "staff"
    MEMBER = "member"
