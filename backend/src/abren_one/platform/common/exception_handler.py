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
import uuid
from typing import TYPE_CHECKING, Any

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework import exceptions as drf_exceptions
from rest_framework.views import exception_handler as drf_default_handler

from abren_one.platform.audit.service import record_security_event
from abren_one.platform.common.context import ActorType
from abren_one.platform.common.exceptions import DomainError, NotFoundError
from abren_one.platform.tenancy.context import extract_organization_id
from abren_one.platform.tenancy.exceptions import TenantContextInvalidError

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


def _extract_target_id(
    context: dict[str, Any],
    organization_id: uuid.UUID | None,
    actor_id: uuid.UUID | None,
    path: str,
) -> uuid.UUID:
    kwargs = context.get("kwargs")
    if isinstance(kwargs, dict):
        for key, value in kwargs.items():
            if key == "pk" or key == "id" or str(key).endswith("_id"):
                try:
                    return uuid.UUID(str(value))
                except ValueError, TypeError:
                    continue
    if organization_id is not None:
        return organization_id
    if actor_id is not None:
        return actor_id
    return uuid.uuid5(uuid.NAMESPACE_URL, path)


def _record_security_denial(
    mapped_exc: Exception,
    context: dict[str, Any],
    code: str,
) -> None:
    """Persist an immutable security audit event for runtime auth/authz denials."""
    is_authn = isinstance(
        mapped_exc,
        (drf_exceptions.AuthenticationFailed, drf_exceptions.NotAuthenticated),
    )
    is_authz = isinstance(
        mapped_exc,
        (drf_exceptions.PermissionDenied, DjangoPermissionDenied),
    )
    if not (is_authn or is_authz):
        return

    view = context.get("view")
    request = context.get("request")
    if view is None or request is None:
        return

    user = getattr(request, "user", None)
    actor_id: uuid.UUID | None = None
    actor_type = "anonymous"
    if user is not None and getattr(user, "is_authenticated", False):
        actor_type = ActorType.USER
        raw_id = getattr(user, "id", None)
        if raw_id is not None:
            try:
                actor_id = raw_id if isinstance(raw_id, uuid.UUID) else uuid.UUID(str(raw_id))
            except ValueError, TypeError:
                actor_id = None

    org_context = getattr(request, "org_context", None)
    organization_id: uuid.UUID | None = None
    actor_role: str | None = None
    if org_context is not None:
        organization_id = org_context.organization_id
        actor_role = org_context.role
    else:
        try:
            organization_id = extract_organization_id(request)
        except TenantContextInvalidError:
            organization_id = None

    path = str(getattr(request, "path", "/"))
    correlation_id = getattr(request, "correlation_id", None) or uuid.uuid4()
    action = "security.authentication.denied" if is_authn else "security.authorization.denied"
    target_type = f"http.{view.__class__.__name__}"[:255]
    target_id = _extract_target_id(context, organization_id, actor_id, path)

    try:
        record_security_event(
            actor_type=actor_type,
            actor_id=actor_id,
            actor_role=actor_role,
            organization_id=organization_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            correlation_id=correlation_id,
            outcome="denied",
            metadata={
                "method": getattr(request, "method", None),
                "path": path,
                "reason": str(mapped_exc),
                "error_code": code,
            },
        )
    except Exception:
        logger.exception("Failed to record security audit event for %s %s", getattr(request, "method", "?"), path)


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
    _record_security_denial(mapped_exc, context, code)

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
