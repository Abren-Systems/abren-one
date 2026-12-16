"""Runtime check of the stock ledger's invariants against a live database.

The standing inventory ledger-invariant suite asserts that every ``StockBalance``
row equals the algebraic sum of its stock ledger entries and that ledger keys and
balance rows are one-to-one — no phantom balance row, no orphaned movement. This
query promotes those same properties into something the application can run
against a live database; it backs the ``verify_stock_ledger_integrity``
management command.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from django.db.models import Sum

from abren_one.modules.inventory.domain.exceptions import InventoryError
from abren_one.modules.inventory.models import StockBalance, StockLedgerEntry
from abren_one.platform.common.context import ExecutionContext

_ZERO = Decimal("0.00")

# A balance is keyed by warehouse, location, item, and batch; a ledger entry
# carries the same four references, so they join on this tuple.
_BalanceKey = tuple[UUID, UUID | None, UUID, UUID | None]


@dataclass(frozen=True)
class StockLedgerViolation:
    """One way an organisation's stock ledger fails its invariants."""

    kind: str
    detail: str


@dataclass(frozen=True)
class StockLedgerIntegrityReport:
    organization_id: UUID
    balances_checked: int
    is_healthy: bool
    violations: list[StockLedgerViolation]


def _key(warehouse_id: UUID, location_id: UUID | None, item_id: UUID, batch_id: UUID | None) -> _BalanceKey:
    return (warehouse_id, location_id, item_id, batch_id)


def _describe(key: _BalanceKey) -> str:
    warehouse_id, location_id, item_id, batch_id = key
    return f"warehouse {warehouse_id} item {item_id} location {location_id or '-'} batch {batch_id or '-'}"


def execute(context: ExecutionContext) -> StockLedgerIntegrityReport:
    """Verify that the organisation's stock ledger and balance projection agree."""
    if context.organization_id is None:
        raise InventoryError("Organization context is required.")

    violations: list[StockLedgerViolation] = []

    ledger_totals: dict[_BalanceKey, Decimal] = {
        _key(row["warehouse_id"], row["location_id"], row["item_id"], row["batch_id"]): row["ledger_total"]
        for row in StockLedgerEntry.objects.filter(organization_id=context.organization_id)
        .values("warehouse_id", "location_id", "item_id", "batch_id")
        .annotate(ledger_total=Sum("quantity"))
    }

    balances = list(StockBalance.objects.filter(organization_id=context.organization_id))

    for balance in balances:
        key = _key(balance.warehouse_id, balance.location_id, balance.item_id, balance.batch_id)
        ledger_total = ledger_totals.pop(key, None)

        if ledger_total is None:
            violations.append(
                StockLedgerViolation(
                    kind="phantom_balance",
                    detail=f"balance row without any ledger entries for {_describe(key)}",
                )
            )
        elif balance.quantity_on_hand != ledger_total:
            violations.append(
                StockLedgerViolation(
                    kind="balance_mismatch",
                    detail=f"balance {balance.quantity_on_hand} != ledger sum {ledger_total} for {_describe(key)}",
                )
            )

        if balance.quantity_on_hand < _ZERO:
            violations.append(
                StockLedgerViolation(
                    kind="negative_on_hand",
                    detail=f"negative on-hand {balance.quantity_on_hand} for {_describe(key)}",
                )
            )

    for key in ledger_totals:
        violations.append(
            StockLedgerViolation(
                kind="orphan_ledger_entry",
                detail=f"ledger entries without a balance row for {_describe(key)}",
            )
        )

    return StockLedgerIntegrityReport(
        organization_id=context.organization_id,
        balances_checked=len(balances),
        is_healthy=not violations,
        violations=violations,
    )
