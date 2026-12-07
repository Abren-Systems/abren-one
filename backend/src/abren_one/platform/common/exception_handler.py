"""Global DRF exception handler producing the standard Abren One error envelope.

Maps the ``DomainError`` hierarchy and all DRF/Django HTTP exceptions to the
envelope defined in ``docs/engineering/api-conventions.md``::

    {"code": "...", "message": "...", "details": [...]}

Mapping rules:
    *NotFoundError  → HTTP 404  (code: ``not_found``)
    *DomainError    → HTTP 400  (code: ``domain_error``)
    ValidationError → HTTP 400  (code: ``validation_error`` + flattened field ``details``)
    Other API/HTTP  → DRF status (code from exception, ``details: []``)
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING, Any

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework import exceptions as drf_exceptions
from rest_framework.views import exception_handler as drf_default_handler

from abren_one.platform.common.exceptions import DomainError, NotFoundError

if TYPE_CHECKING:
    from rest_framework.response import Response

logger = logging.getLogger(__name__)


def _flatten_error_details(data: Any, prefix: str = "") -> list[dict[str, str]]:
    """Flatten nested DRF validation structures into ``{field, message, code}`` items."""
    if isinstance(data, dict):
        items: list[dict[str, str]] = []
        for key, value in data.items():
            field = f"{prefix}.{key}" if prefix else str(key)
            items.extend(_flatten_error_details(value, prefix=field))
        return items

    if isinstance(data, list):
        items = []
        for idx, item in enumerate(data):
            if isinstance(item, (dict, list)):
                field = f"{prefix}[{idx}]" if prefix else f"[{idx}]"
                items.extend(_flatten_error_details(item, prefix=field))
            else:
                items.append(
                    {
                        "field": prefix or "non_field_errors",
                        "message": str(item),
                        "code": str(getattr(item, "code", "invalid")),
                    }
                )
        return items

    return [
        {
            "field": prefix or "non_field_errors",
            "message": str(data),
            "code": str(getattr(data, "code", "invalid")),
        }
    ]


def _resolve_error_code(exc: Exception, mapped_exc: Exception) -> str:
    """Resolve a machine-readable error code for the envelope."""
    if isinstance(exc, (NotFoundError, Http404)):
        return "not_found"
    if isinstance(exc, DomainError):
        return "domain_error"
    if isinstance(exc, DjangoPermissionDenied):
        return "permission_denied"
    if isinstance(mapped_exc, drf_exceptions.ValidationError):
        return "validation_error"
    if isinstance(mapped_exc, drf_exceptions.APIException):
        detail = mapped_exc.detail
        if isinstance(detail, drf_exceptions.ErrorDetail) and detail.code:
            return str(detail.code)
        return str(mapped_exc.default_code)
    return "error"


def handle_domain_exception(exc: Exception, context: dict[str, Any]) -> Response | None:
    """Custom DRF exception handler returning ``{code, message, details}``.

    1. Convert :class:`NotFoundError` to DRF ``NotFound``.
    2. Convert :class:`DomainError` to DRF ``ValidationError``.
    3. Delegate to DRF's default handler.
    4. Normalize the resulting ``response.data`` into the standard envelope.
    """
    mapped_exc: Exception = exc
    if isinstance(exc, NotFoundError):
        mapped_exc = drf_exceptions.NotFound(detail=str(exc))
        mapped_exc.__cause__ = exc
    elif isinstance(exc, DomainError):
        mapped_exc = drf_exceptions.ValidationError(detail=str(exc), code="domain_error")
        mapped_exc.__cause__ = exc

    response = drf_default_handler(mapped_exc, context)
    if response is None:
        return None

    code = _resolve_error_code(exc, mapped_exc)

    if isinstance(exc, DomainError):
        response.data = {
            "code": code,
            "message": str(exc),
            "details": [],
        }
        return response

    data = response.data
    if isinstance(data, dict) and "detail" in data and len(data) == 1:
        response.data = {
            "code": code,
            "message": str(data["detail"]),
            "details": [],
        }
        return response

    details = _flatten_error_details(data)
    if len(details) == 1:
        field = details[0]["field"]
        msg = details[0]["message"]
        message = msg if field == "non_field_errors" else f"{field}: {msg}"
    elif details:
        message = "Validation failed."
    else:
        message = str(mapped_exc)

    response.data = {
        "code": code,
        "message": message,
        "details": details,
    }
    return response
