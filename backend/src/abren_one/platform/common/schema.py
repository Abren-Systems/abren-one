"""Custom drf-spectacular schema generator for Abren One conventions."""

from __future__ import annotations

import re

from drf_spectacular.openapi import AutoSchema
from drf_spectacular.settings import spectacular_settings
from drf_spectacular.utils import OpenApiResponse

from abren_one.platform.common.query_params import PaginatedResponseSerializer


class AbrenAutoSchema(AutoSchema):
    """Ensure offset-paginated GET views keep ``_list`` operation IDs."""

    def _returns_paginated_envelope(self) -> bool:
        serializer = self.get_response_serializers()
        if isinstance(serializer, dict) and serializer:
            str_map = {str(code): s for code, s in serializer.items()}
            serializer = str_map[min(str_map)]
        if isinstance(serializer, OpenApiResponse):
            serializer = serializer.response
        if isinstance(serializer, PaginatedResponseSerializer):
            return True
        return isinstance(serializer, type) and issubclass(serializer, PaginatedResponseSerializer)

    def get_operation_id(self) -> str:
        tokenized_path = [t.replace("-", "_") for t in self._tokenize_path()]

        if self.method == "GET" and (self._is_list_view() or self._returns_paginated_envelope()):
            action = "list"
        else:
            action = self.method_mapping[self.method.lower()]

        if not tokenized_path:
            tokenized_path.append("root")

        if re.search(r"<drf_format_suffix\w*:\w+>", self.path_regex):
            tokenized_path.append("formatted")

        if spectacular_settings.OPERATION_ID_METHOD_POSITION == "PRE":
            return "_".join([action, *tokenized_path])
        if spectacular_settings.OPERATION_ID_METHOD_POSITION == "POST":
            return "_".join([*tokenized_path, action])
        raise ValueError("Invalid OPERATION_ID_METHOD_POSITION")
