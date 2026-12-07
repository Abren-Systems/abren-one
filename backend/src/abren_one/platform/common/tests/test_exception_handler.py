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
