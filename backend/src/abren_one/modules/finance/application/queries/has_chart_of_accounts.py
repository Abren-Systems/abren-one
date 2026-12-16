"""Query to determine whether an organization has configured a chart of accounts."""

from uuid import UUID

from abren_one.modules.finance.models import GLAccount


def execute(organization_id: UUID) -> bool:
    """Return whether the organization has at least one GL account defined.

    Cross-module bridges use this to distinguish an organization that has not
    adopted the General Ledger at all (a graceful no-op) from one that has a
    chart of accounts but is missing a required standard account — the latter is
    a configuration error that must not be silently swallowed.
    """
    return GLAccount.objects.filter(organization_id=organization_id).exists()
