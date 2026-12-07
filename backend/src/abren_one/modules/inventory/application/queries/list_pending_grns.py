"""Query to list procurement goods receipts available for inventory intake."""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from uuid import UUID

from django.db import models

from abren_one.modules.inventory.domain.exceptions import InventoryError
from abren_one.modules.inventory.models import StockLedgerEntry
from abren_one.modules.procurement.public import list_inspected_goods_receipts
from abren_one.platform.authorization.evaluator import check_permission
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult, paginate_sequence


@dataclass(frozen=True)
class PendingGRNItemResult:
    grn_item_id: UUID
    po_item_id: UUID
    description: str
    quantity_received: Decimal
    quantity_accepted: Decimal
    quantity_already_received: Decimal
    quantity_remaining: Decimal
    unit: str
    unit_price: Decimal


@dataclass(frozen=True)
class PendingGRNResult:
    grn_id: UUID
    receipt_number: str
    purchase_order_id: UUID
    purchase_order_number: str
    vendor_name: str
    received_date: date
    total_items: int
    items: list[PendingGRNItemResult]


def execute_paginated(
    context: ExecutionContext,
    *,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[PendingGRNResult]:
    """List inspected goods receipts with accepted items pending inventory intake."""
    if context.organization_id is None:
        raise InventoryError("Organization context is required.")

    check_permission(context, "inventory:stock:view")

    results: list[PendingGRNResult] = []
    term = (search or "").strip().lower()
    chunk_size = 200
    chunk_offset = 0

    while True:
        grns = list_inspected_goods_receipts(
            context.organization_id,
            receipt_type="goods",
            limit=chunk_size,
            offset=chunk_offset,
        )
        for grn in grns:
            if term and (
                term not in grn.receipt_number.lower()
                and term not in grn.purchase_order_number.lower()
                and term not in grn.vendor_name.lower()
            ):
                continue

            pending_items: list[PendingGRNItemResult] = []

            for item in grn.items:
                if not item.is_inspected or item.quantity_accepted <= Decimal("0.00"):
                    continue

                already_received = StockLedgerEntry.objects.filter(
                    transaction__goods_receipt_id=grn.grn_id,
                    po_item_id=item.po_item_id,
                    quantity__gt=0,
                ).aggregate(total=models.Sum("quantity"))["total"] or Decimal("0.00")

                already_recv_dec = Decimal(str(already_received))
                remaining = max(Decimal("0.00"), item.quantity_accepted - already_recv_dec)

                if remaining > Decimal("0.00"):
                    pending_items.append(
                        PendingGRNItemResult(
                            grn_item_id=item.grn_item_id,
                            po_item_id=item.po_item_id,
                            description=item.description,
                            quantity_received=item.quantity_received,
                            quantity_accepted=item.quantity_accepted,
                            quantity_already_received=already_recv_dec,
                            quantity_remaining=remaining,
                            unit=item.unit,
                            unit_price=item.unit_price,
                        )
                    )

            if pending_items:
                results.append(
                    PendingGRNResult(
                        grn_id=grn.grn_id,
                        receipt_number=grn.receipt_number,
                        purchase_order_id=grn.purchase_order_id,
                        purchase_order_number=grn.purchase_order_number,
                        vendor_name=grn.vendor_name,
                        received_date=grn.received_date,
                        total_items=len(pending_items),
                        items=pending_items,
                    )
                )

        if len(grns) < chunk_size:
            break
        chunk_offset += chunk_size

    return paginate_sequence(results, limit=limit, offset=offset)


def execute(
    context: ExecutionContext,
    *,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[PendingGRNResult]:
    """List inspected goods receipts that have accepted items not yet fully received into inventory."""
    return execute_paginated(context, search=search, limit=limit, offset=offset).results
