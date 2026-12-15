from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.finance.domain.exceptions import FinanceDomainError
from abren_one.modules.finance.models import GLAccount
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class GLAccountSummaryResult:
    id: UUID
    code: str
    name: str
    account_type: str
    currency: str
    is_active: bool


def execute_paginated(
    context: ExecutionContext,
    account_type: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[GLAccountSummaryResult]:
    """List accounts for the active organization with offset pagination."""
    if context.organization_id is None:
        raise FinanceDomainError("Organization context is required.")

    qs = GLAccount.objects.filter(organization_id=context.organization_id)
    if account_type:
        qs = qs.filter(account_type=account_type)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(code__icontains=term) | Q(name__icontains=term))

    total, accounts = paginate_queryset(qs.order_by("code", "id"), limit=limit, offset=offset)
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            GLAccountSummaryResult(
                id=acc.id,
                code=acc.code,
                name=acc.name,
                account_type=acc.account_type,
                currency=acc.currency,
                is_active=acc.is_active,
            )
            for acc in accounts
        ],
    )


def execute(
    context: ExecutionContext,
    account_type: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[GLAccountSummaryResult]:
    """List all accounts for the active organization (§6.2)."""
    return execute_paginated(
        context=context,
        account_type=account_type,
        is_active=is_active,
        search=search,
        limit=limit,
        offset=offset,
    ).results
