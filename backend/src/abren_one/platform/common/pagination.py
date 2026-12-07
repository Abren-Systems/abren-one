"""Shared offset-pagination result types and helpers (framework-agnostic)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from django.db.models import Model, QuerySet


@dataclass(frozen=True, slots=True)
class PaginatedResult[T]:
    """Standard offset-paginated collection returned by list queries."""

    count: int
    limit: int
    offset: int
    results: list[T]


def paginate_queryset[M: "Model"](
    queryset: QuerySet[M],
    *,
    limit: int,
    offset: int,
) -> tuple[int, list[M]]:
    """Return ``(total_count, page_items)`` for a Django QuerySet."""
    total = queryset.count()
    items = list(queryset[offset : offset + limit])
    return total, items


def paginate_sequence[T](
    items: Sequence[T],
    *,
    limit: int,
    offset: int,
) -> PaginatedResult[T]:
    """Slice an in-memory sequence into a ``PaginatedResult``."""
    all_items = list(items)
    return PaginatedResult(
        count=len(all_items),
        limit=limit,
        offset=offset,
        results=all_items[offset : offset + limit],
    )
