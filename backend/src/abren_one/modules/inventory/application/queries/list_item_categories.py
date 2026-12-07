from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.inventory.domain.exceptions import InventoryError
from abren_one.modules.inventory.models import ItemCategory
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class ItemCategorySummaryResult:
    id: UUID
    name: str
    code: str
    description: str
    parent_id: UUID | None
    parent_name: str | None


def execute_paginated(
    context: ExecutionContext,
    *,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[ItemCategorySummaryResult]:
    """List item categories for the active organization with offset pagination."""
    if context.organization_id is None:
        raise InventoryError("Organization context is required.")

    qs = ItemCategory.objects.filter(organization_id=context.organization_id)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(name__icontains=term) | Q(code__icontains=term))

    total, categories = paginate_queryset(
        qs.select_related("parent").order_by("name", "id"),
        limit=limit,
        offset=offset,
    )

    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            ItemCategorySummaryResult(
                id=cat.id,
                name=cat.name,
                code=cat.code,
                description=cat.description,
                parent_id=cat.parent_id,
                parent_name=cat.parent.name if cat.parent else None,
            )
            for cat in categories
        ],
    )


def execute(
    context: ExecutionContext,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[ItemCategorySummaryResult]:
    """List all item categories for the active organization."""
    return execute_paginated(context=context, search=search, limit=limit, offset=offset).results
