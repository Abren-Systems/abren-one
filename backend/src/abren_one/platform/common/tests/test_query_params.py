import pytest
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from abren_one.platform.common.query_params import (
    CompactPaginationQuerySerializer,
    PaginationQuerySerializer,
    parse_query_params,
)


class _SampleFilterQuerySerializer(PaginationQuerySerializer):
    is_active = serializers.BooleanField(required=False, allow_null=True, default=None)
    item_id = serializers.UUIDField(required=False, allow_null=True, default=None)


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
