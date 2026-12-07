from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.inventory.domain.exceptions import InventoryError
from abren_one.modules.inventory.models import Warehouse
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult


@dataclass(frozen=True)
class WarehouseSummaryResult:
    id: UUID
    name: str
    code: str
    warehouse_type: str
    branch_id: UUID | None
    custodian_id: UUID | None
    is_active: bool
    location_count: int


def execute_paginated(
    context: ExecutionContext,
    branch_id: UUID | None = None,
    warehouse_type: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[WarehouseSummaryResult]:
    """List warehouses for the active organization with offset pagination."""
    if context.organization_id is None:
        raise InventoryError("Organization context is required.")

    qs = Warehouse.objects.filter(organization_id=context.organization_id)

    if branch_id:
        qs = qs.filter(branch_id=branch_id)
    if warehouse_type:
        qs = qs.filter(warehouse_type=warehouse_type)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(name__icontains=term) | Q(code__icontains=term))

    total = qs.count()
    warehouses = qs.prefetch_related("locations").order_by("name", "id")[offset : offset + limit]

    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            WarehouseSummaryResult(
                id=wh.id,
                name=wh.name,
                code=wh.code,
                warehouse_type=wh.warehouse_type,
                branch_id=wh.branch_id,
                custodian_id=wh.custodian_id,
                is_active=wh.is_active,
                location_count=len(wh.locations.all()),
            )
            for wh in warehouses
        ],
    )


def execute(
    context: ExecutionContext,
    branch_id: UUID | None = None,
    warehouse_type: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[WarehouseSummaryResult]:
    """List warehouses for the active organization with bounded pagination."""
    return execute_paginated(
        context=context,
        branch_id=branch_id,
        warehouse_type=warehouse_type,
        is_active=is_active,
        search=search,
        limit=limit,
        offset=offset,
    ).results
