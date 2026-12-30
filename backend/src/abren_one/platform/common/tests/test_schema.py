from __future__ import annotations

from typing import Any
from unittest.mock import patch

import pytest
from drf_spectacular.settings import spectacular_settings
from drf_spectacular.utils import OpenApiResponse
from rest_framework import serializers

from abren_one.platform.common.query_params import PaginatedResponseSerializer
from abren_one.platform.common.schema import AbrenAutoSchema


class _SampleItemSerializer(serializers.Serializer):
    id = serializers.UUIDField()


class _SamplePaginatedSerializer(PaginatedResponseSerializer):
    results = _SampleItemSerializer(many=True)


def _make_schema(
    *,
    method: str = "GET",
    path: str = "/api/v1/things/",
    path_regex: str = r"^/api/v1/things/$",
    path_prefix: str = "/api/v1/",
    is_list: bool = False,
    response_serializer: Any = None,
) -> AbrenAutoSchema:
    schema = AbrenAutoSchema()
    schema.method = method
    schema.path = path
    schema.path_regex = path_regex
    schema.path_prefix = path_prefix
    schema.method_mapping = {
        "get": "retrieve",
        "post": "create",
        "put": "update",
        "patch": "partial_update",
        "delete": "destroy",
    }
    schema._is_list_view = lambda *args, **kwargs: is_list
    schema.get_response_serializers = lambda: response_serializer
    return schema


class TestAbrenAutoSchema:
    def test_returns_paginated_envelope_variants(self) -> None:
        # Dict keyed by status code -> chooses minimum code, unwraps OpenApiResponse
        s_dict = _make_schema(
            response_serializer={
                400: _SampleItemSerializer,
                200: OpenApiResponse(response=_SamplePaginatedSerializer),
            }
        )
        assert s_dict._returns_paginated_envelope() is True

        # Direct instance of PaginatedResponseSerializer
        s_inst = _make_schema(response_serializer=_SamplePaginatedSerializer())
        assert s_inst._returns_paginated_envelope() is True

        # Plain non-paginated serializer class
        s_plain = _make_schema(response_serializer=_SampleItemSerializer)
        assert s_plain._returns_paginated_envelope() is False

        # Empty dict / None
        s_empty = _make_schema(response_serializer={})
        assert s_empty._returns_paginated_envelope() is False

    def test_get_operation_id_uses_list_for_paginated_get(self) -> None:
        schema = _make_schema(
            method="GET",
            path="/api/v1/my-things/",
            path_regex=r"^/api/v1/my-things/$",
            is_list=False,
            response_serializer=_SamplePaginatedSerializer,
        )
        assert schema.get_operation_id() == "my_things_list"

    def test_get_operation_id_handles_non_list_root_and_format_suffix(self) -> None:
        schema = _make_schema(
            method="POST",
            path="/",
            path_regex=r"^/<drf_format_suffix:format>$",
            is_list=False,
            response_serializer=_SampleItemSerializer,
        )
        assert schema.get_operation_id() == "root_formatted_create"

    def test_get_operation_id_respects_method_position(self) -> None:
        schema = _make_schema(
            method="GET",
            path="/api/v1/items/",
            path_regex=r"^/api/v1/items/$",
            is_list=True,
            response_serializer=_SampleItemSerializer,
        )
        with patch.object(spectacular_settings, "OPERATION_ID_METHOD_POSITION", "PRE"):
            assert schema.get_operation_id() == "list_items"

        with patch.object(spectacular_settings, "OPERATION_ID_METHOD_POSITION", "POST"):
            assert schema.get_operation_id() == "items_list"

        with (
            patch.object(spectacular_settings, "OPERATION_ID_METHOD_POSITION", "INVALID"),
            pytest.raises(ValueError, match="Invalid OPERATION_ID_METHOD_POSITION"),
        ):
            schema.get_operation_id()
