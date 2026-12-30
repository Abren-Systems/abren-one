import importlib
import logging
import sys
from unittest.mock import patch

import pytest
from django.core.exceptions import ImproperlyConfigured
from rest_framework import status
from rest_framework.test import APIClient


def _load_production_settings(monkeypatch: pytest.MonkeyPatch, overrides: dict[str, str]):
    """Load config.settings.production in an isolated module import with env overrides."""
    env = {
        "DJANGO_SECRET_KEY": "a" * 64,
        "ALLOWED_HOSTS": "app.abren.org",
        "CSRF_TRUSTED_ORIGINS": "https://app.abren.org",
        "DATABASE_NAME": "abren_one",
        "DATABASE_USER": "abren",
        "DATABASE_PASSWORD": "very-strong-prod-password-123",
        "SECURE_SSL_REDIRECT": "True",
        "SESSION_COOKIE_SECURE": "True",
        "CSRF_COOKIE_SECURE": "True",
        **overrides,
    }
    for key, value in env.items():
        monkeypatch.setenv(key, value)

    sys.modules.pop("config.settings.production", None)
    return importlib.import_module("config.settings.production")


@pytest.mark.django_db
def test_health_and_ready_emit_no_store_headers_and_log_db_failures(caplog: pytest.LogCaptureFixture) -> None:
    client = APIClient()

    health_res = client.get("/health/")
    assert health_res.status_code == status.HTTP_200_OK
    assert health_res["Cache-Control"] == "no-store"

    ready_res = client.get("/ready/")
    assert ready_res.status_code == status.HTTP_200_OK
    assert ready_res["Cache-Control"] == "no-store"

    with (
        caplog.at_level(logging.WARNING, logger="abren_one.health"),
        patch("config.health.connection.cursor", side_effect=RuntimeError("db down")),
    ):
        failed_res = client.get("/ready/")

    assert failed_res.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
    assert failed_res["Cache-Control"] == "no-store"
    assert failed_res.json() == {"status": "unavailable"}
    assert "Readiness database check failed." in caplog.text


def test_production_settings_harden_db_and_openapi_permissions(monkeypatch: pytest.MonkeyPatch) -> None:
    prod = _load_production_settings(monkeypatch, {})
    try:
        db_cfg = prod.DATABASES["default"]
        assert db_cfg["CONN_MAX_AGE"] == 600
        assert db_cfg["CONN_HEALTH_CHECKS"] is True
        assert db_cfg["OPTIONS"]["connect_timeout"] == 10
        assert prod.SPECTACULAR_SETTINGS["SERVE_PERMISSIONS"] == ["rest_framework.permissions.IsAuthenticated"]
        assert "abren_one" in prod.LOGGING["loggers"]
    finally:
        sys.modules.pop("config.settings.production", None)


def test_production_settings_reject_placeholder_secrets_under_https(monkeypatch: pytest.MonkeyPatch) -> None:
    with pytest.raises(ImproperlyConfigured, match="DJANGO_SECRET_KEY"):
        _load_production_settings(
            monkeypatch,
            {"DJANGO_SECRET_KEY": "insecure-compose-secret-key-change-in-production"},
        )
    sys.modules.pop("config.settings.production", None)

    with pytest.raises(ImproperlyConfigured, match="DJANGO_SECRET_KEY"):
        _load_production_settings(monkeypatch, {"DJANGO_SECRET_KEY": "too-short"})
    sys.modules.pop("config.settings.production", None)

    with pytest.raises(ImproperlyConfigured, match="DATABASE_PASSWORD"):
        _load_production_settings(monkeypatch, {"DATABASE_PASSWORD": "abren_secret"})
    sys.modules.pop("config.settings.production", None)


def test_production_settings_allow_compose_preflight_when_ssl_redirect_disabled(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    prod = _load_production_settings(
        monkeypatch,
        {
            "DJANGO_SECRET_KEY": "insecure-compose-secret-key-change-in-production",
            "DATABASE_PASSWORD": "abren_secret",
            "SECURE_SSL_REDIRECT": "False",
            "SESSION_COOKIE_SECURE": "False",
            "CSRF_COOKIE_SECURE": "False",
        },
    )
    try:
        assert prod.SECURE_SSL_REDIRECT is False
    finally:
        sys.modules.pop("config.settings.production", None)


@pytest.mark.django_db
def test_schema_and_docs_require_auth_when_spectacular_restricted() -> None:
    from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView
    from rest_framework.permissions import IsAuthenticated

    client = APIClient()
    with (
        patch.object(SpectacularAPIView, "permission_classes", [IsAuthenticated]),
        patch.object(SpectacularSwaggerView, "permission_classes", [IsAuthenticated]),
        patch.object(SpectacularRedocView, "permission_classes", [IsAuthenticated]),
    ):
        assert client.get("/api/schema/").status_code == status.HTTP_403_FORBIDDEN
        assert client.get("/api/docs/").status_code == status.HTTP_403_FORBIDDEN
        assert client.get("/api/redoc/").status_code == status.HTTP_403_FORBIDDEN
