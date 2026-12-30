from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework import exceptions as drf_exceptions
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from abren_one.platform.common.exception_handler import handle_domain_exception
from abren_one.platform.common.exceptions import DomainError, NotFoundError


def _context() -> dict:
    factory = APIRequestFactory()
    return {"request": Request(factory.get("/")), "view": None}


class TestHandleDomainException:
    def test_not_found_error_returns_404_envelope(self) -> None:
        response = handle_domain_exception(NotFoundError("Beneficiary not found."), _context())
        assert response is not None
        assert response.status_code == 404
        assert response.data == {
            "code": "not_found",
            "message": "Beneficiary not found.",
            "details": [],
        }

    def test_domain_error_returns_400_envelope(self) -> None:
        response = handle_domain_exception(DomainError("Journal entry is not balanced."), _context())
        assert response is not None
        assert response.status_code == 400
        assert response.data == {
            "code": "domain_error",
            "message": "Journal entry is not balanced.",
            "details": [],
        }

    def test_single_field_validation_error(self) -> None:
        exc = drf_exceptions.ValidationError({"code": ["This field is required."]})
        response = handle_domain_exception(exc, _context())
        assert response is not None
        assert response.status_code == 400
        assert response.data == {
            "code": "validation_error",
            "message": "code: This field is required.",
            "details": [
                {
                    "field": "code",
                    "message": "This field is required.",
                    "code": "invalid",
                }
            ],
        }

    def test_multi_field_and_nested_validation_error(self) -> None:
        exc = drf_exceptions.ValidationError(
            {
                "memo": ["This field is required."],
                "lines": [{"account_id": ["Must be a valid UUID."]}],
            }
        )
        response = handle_domain_exception(exc, _context())
        assert response is not None
        assert response.status_code == 400
        assert isinstance(response.data, dict)
        assert response.data["code"] == "validation_error"
        assert response.data["message"] == "Validation failed."
        assert response.data["details"] == [
            {"field": "memo", "message": "This field is required.", "code": "invalid"},
            {"field": "lines[0].account_id", "message": "Must be a valid UUID.", "code": "invalid"},
        ]

    def test_drf_permission_denied_and_throttled(self) -> None:
        denied = handle_domain_exception(drf_exceptions.PermissionDenied("Access denied."), _context())
        assert denied is not None
        assert denied.status_code == 403
        assert denied.data == {
            "code": "permission_denied",
            "message": "Access denied.",
            "details": [],
        }

        throttled = handle_domain_exception(drf_exceptions.Throttled(wait=30), _context())
        assert throttled is not None
        assert throttled.status_code == 429
        assert isinstance(throttled.data, dict)
        assert throttled.data["code"] == "throttled"
        assert throttled.data["details"] == []

    def test_django_http404_and_permission_denied(self) -> None:
        not_found = handle_domain_exception(Http404("Missing"), _context())
        assert not_found is not None
        assert not_found.status_code == 404
        assert isinstance(not_found.data, dict)
        assert not_found.data["code"] == "not_found"

        denied = handle_domain_exception(DjangoPermissionDenied("Forbidden"), _context())
        assert denied is not None
        assert denied.status_code == 403
        assert isinstance(denied.data, dict)
        assert denied.data["code"] == "permission_denied"

    def test_unhandled_exception_returns_none(self) -> None:
        response = handle_domain_exception(RuntimeError("boom"), _context())
        assert response is None

    def test_list_and_scalar_validation_errors(self) -> None:
        # Top-level list of scalar strings
        list_exc = drf_exceptions.ValidationError(["Bad request.", "Also bad."])
        list_resp = handle_domain_exception(list_exc, _context())
        assert list_resp is not None
        assert list_resp.status_code == 400
        assert isinstance(list_resp.data, dict)
        assert list_resp.data["code"] == "validation_error"
        assert list_resp.data["message"] == "Validation failed."
        assert len(list_resp.data["details"]) == 2
        assert list_resp.data["details"][0]["field"] == "non_field_errors"

        # Single nested list of dicts without outer prefix
        from abren_one.platform.common.exception_handler import _flatten_error_details, _resolve_error_code

        assert _flatten_error_details([{"a": "bad"}]) == [{"field": "[0].a", "message": "bad", "code": "invalid"}]
        assert _flatten_error_details("bare string") == [
            {"field": "non_field_errors", "message": "bare string", "code": "invalid"}
        ]
        assert _resolve_error_code(RuntimeError("x"), RuntimeError("x")) == "error"

        # APIException whose detail is a dict (non-ErrorDetail) falls back to default_code
        class _DictDetailException(drf_exceptions.APIException):
            status_code = 409
            default_code = "conflict"

        api_exc = _DictDetailException(detail={"state": "locked"})
        api_resp = handle_domain_exception(api_exc, _context())
        assert api_resp is not None
        assert api_resp.status_code == 409
        assert isinstance(api_resp.data, dict)
        assert api_resp.data["code"] == "conflict"

    def test_empty_dict_validation_error_falls_back_to_exc_str(self) -> None:
        from unittest.mock import patch

        from rest_framework.response import Response

        with patch(
            "abren_one.platform.common.exception_handler.drf_default_handler",
            return_value=Response({}, status=400),
        ):
            resp = handle_domain_exception(drf_exceptions.ValidationError({}), _context())
        assert resp is not None
        assert isinstance(resp.data, dict)
        assert resp.data["details"] == []
        assert resp.data["message"] != ""

    def test_security_denial_target_id_and_audit_failure_paths(self) -> None:
        import uuid
        from types import SimpleNamespace
        from unittest.mock import patch

        from abren_one.platform.common.exception_handler import _extract_target_id, _record_security_denial

        # Non-UUID kwarg is skipped, falls through to actor_id
        actor_id = uuid.uuid4()
        assert _extract_target_id({"kwargs": {"pk": "not-a-uuid"}}, None, actor_id, "/x") == actor_id

        # Invalid user ID and audit recording exception are caught and logged
        factory = APIRequestFactory()
        raw_req = factory.get("/api/v1/secret/")
        drf_req = Request(raw_req)
        fake_req = SimpleNamespace(
            user=SimpleNamespace(is_authenticated=True, id="not-a-uuid"),
            path=drf_req.path,
            method=drf_req.method,
            META=drf_req.META,
            headers=drf_req.headers,
        )
        ctx = {"request": fake_req, "view": SimpleNamespace()}

        with patch(
            "abren_one.platform.common.exception_handler.record_security_event",
            side_effect=RuntimeError("db down"),
        ):
            _record_security_denial(drf_exceptions.PermissionDenied("no"), ctx, "permission_denied")
