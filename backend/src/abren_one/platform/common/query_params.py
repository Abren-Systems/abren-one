"""Shared DRF query-parameter serializers and validation helpers."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from rest_framework import serializers

if TYPE_CHECKING:
    from rest_framework.request import Request


class PaginationQuerySerializer(serializers.Serializer):
    """Shared query-parameter serializer for limit/offset list endpoints."""

    limit = serializers.IntegerField(required=False, default=100, min_value=1, max_value=500)
    offset = serializers.IntegerField(required=False, default=0, min_value=0)


class CompactPaginationQuerySerializer(serializers.Serializer):
    """Query-parameter serializer with smaller default/max page sizes (50 / 200)."""

    limit = serializers.IntegerField(required=False, default=50, min_value=1, max_value=200)
    offset = serializers.IntegerField(required=False, default=0, min_value=0)


def parse_query_params(serializer_class: type[serializers.Serializer], request: Request) -> dict[str, Any]:
    """Validate ``request.query_params`` using *serializer_class* and return validated data."""
    serializer = serializer_class(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data
