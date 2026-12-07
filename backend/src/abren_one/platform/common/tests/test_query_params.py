import pytest
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from abren_one.platform.common.pagination import PaginatedResult, paginate_sequence
from abren_one.platform.common.query_params import (
    CompactPaginationQuerySerializer,
    CompactSearchPaginationQuerySerializer,
    PaginationQuerySerializer,
    SearchPaginationQuerySerializer,
    make_paginated_serializer,
    parse_query_params,
)


class _SampleFilterQuerySerializer(PaginationQuerySerializer):
    is_active = serializers.BooleanField(required=False, allow_null=True, default=None)
    item_id = serializers.UUIDField(required=False, allow_null=True, default=None)


class _SampleItemResponseSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()


_SamplePaginatedResponseSerializer = make_paginated_serializer(_SampleItemResponseSerializer)


class TestQueryParams:
    def test_pagination_defaults(self) -> None:
        factory = APIRequestFactory()
        request = Request(factory.get("/"))
        params = parse_query_params(PaginationQuerySerializer, request)
        assert params == {"limit": 100, "offset": 0}

        compact = parse_query_params(CompactPaginationQuerySerializer, request)
        assert compact == {"limit": 50, "offset": 0}

    def test_pagination_valid_values_and_bounds(self) -> None:
        factory = APIRequestFactory()
        request = Request(factory.get("/", {"limit": "25", "offset": "10"}))
        params = parse_query_params(PaginationQuerySerializer, request)
        assert params == {"limit": 25, "offset": 10}

        with pytest.raises(ValidationError):
            parse_query_params(PaginationQuerySerializer, Request(factory.get("/", {"limit": "0"})))

        with pytest.raises(ValidationError):
            parse_query_params(PaginationQuerySerializer, Request(factory.get("/", {"limit": "501"})))

        with pytest.raises(ValidationError):
            parse_query_params(PaginationQuerySerializer, Request(factory.get("/", {"offset": "-1"})))

        with pytest.raises(ValidationError):
            parse_query_params(PaginationQuerySerializer, Request(factory.get("/", {"limit": "abc"})))

    def test_boolean_and_uuid_query_params(self) -> None:
        factory = APIRequestFactory()
        uid = "12345678-1234-5678-1234-567812345678"
        request = Request(factory.get("/", {"is_active": "true", "item_id": uid}))
        params = parse_query_params(_SampleFilterQuerySerializer, request)
        assert params["is_active"] is True
        assert str(params["item_id"]) == uid

        with pytest.raises(ValidationError):
            parse_query_params(_SampleFilterQuerySerializer, Request(factory.get("/", {"item_id": "not-a-uuid"})))

    def test_search_pagination_query_serializers(self) -> None:
        factory = APIRequestFactory()
        params = parse_query_params(
            SearchPaginationQuerySerializer,
            Request(factory.get("/", {"search": "clinic", "limit": "25", "offset": "50"})),
        )
        assert params == {"limit": 25, "offset": 50, "search": "clinic"}

        compact = parse_query_params(
            CompactSearchPaginationQuerySerializer,
            Request(factory.get("/", {"search": ""})),
        )
        assert compact == {"limit": 50, "offset": 0, "search": ""}

    def test_paginate_sequence_and_response_serializer(self) -> None:
        items = [{"id": i, "name": f"Item {i}"} for i in range(1, 6)]
        page = paginate_sequence(items, limit=2, offset=2)
        assert isinstance(page, PaginatedResult)
        assert page.count == 5
        assert page.limit == 2
        assert page.offset == 2
        assert [x["id"] for x in page.results] == [3, 4]

        data = _SamplePaginatedResponseSerializer(page).data
        assert data == {
            "count": 5,
            "limit": 2,
            "offset": 2,
            "results": [
                {"id": 3, "name": "Item 3"},
                {"id": 4, "name": "Item 4"},
            ],
        }
