"""Shared DRF query-parameter serializers, paginated envelopes, and validation helpers."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from rest_framework import serializers

if TYPE_CHECKING:
    from rest_framework.request import Request


class PaginationQuerySerializer(serializers.Serializer):
    """Shared query-parameter serializer for limit/offset list endpoints."""

    limit = serializers.IntegerField(required=False, default=100, min_value=1, max_value=500)
    offset = serializers.IntegerField(required=False, default=0, min_value=0)


class SearchPaginationQuerySerializer(PaginationQuerySerializer):
    """Pagination query-parameter serializer with optional ``search`` query."""

    search = serializers.CharField(required=False, allow_blank=True, default=None)


class CompactPaginationQuerySerializer(serializers.Serializer):
    """Query-parameter serializer with smaller default/max page sizes (50 / 200)."""

    limit = serializers.IntegerField(required=False, default=50, min_value=1, max_value=200)
    offset = serializers.IntegerField(required=False, default=0, min_value=0)


class CompactSearchPaginationQuerySerializer(CompactPaginationQuerySerializer):
    """Compact pagination query-parameter serializer with optional ``search`` query."""

    search = serializers.CharField(required=False, allow_blank=True, default=None)


class PaginatedResponseSerializer(serializers.Serializer):
    """Base DRF response serializer for offset-paginated collections."""

    count = serializers.IntegerField(min_value=0)
    limit = serializers.IntegerField(min_value=1)
    offset = serializers.IntegerField(min_value=0)


def make_paginated_serializer(
    item_serializer: type[serializers.Serializer],
    *,
    name: str | None = None,
) -> type[PaginatedResponseSerializer]:
    """Build a named DRF serializer wrapping *item_serializer* in ``results``."""
    cls_name = name or f"Paginated{item_serializer.__name__}"
    return type(  # type: ignore[return-value]
        cls_name,
        (PaginatedResponseSerializer,),
        {
            "__module__": item_serializer.__module__,
            "results": item_serializer(many=True),
        },
    )


def parse_query_params(serializer_class: type[serializers.Serializer], request: Request) -> dict[str, Any]:
    """Validate ``request.query_params`` using *serializer_class* and return validated data."""
    serializer = serializer_class(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data
