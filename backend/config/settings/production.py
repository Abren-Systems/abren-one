"""
Production settings for Abren One.

All secrets must come from environment variables.
"""

import os

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403

_INSECURE_SECRET_PREFIXES = (
    "django-insecure-",
    "insecure-",
    "change-me",
)
_INSECURE_DB_PASSWORDS = {
    "abren_secret",
    "change-me-to-a-secure-db-password",
    "postgres",
    "password",
}

# ---------------------------------------------------------------------------
# Security
# ---------------------------------------------------------------------------
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]

DEBUG = os.environ.get("DEBUG", "False").lower() in ("true", "1")

_allowed = os.environ.get("ALLOWED_HOSTS") or os.environ.get("DJANGO_ALLOWED_HOSTS", "")
ALLOWED_HOSTS = [h.strip() for h in _allowed.split(",") if h.strip()]
CSRF_TRUSTED_ORIGINS = [o.strip() for o in os.environ.get("CSRF_TRUSTED_ORIGINS", "").split(",") if o.strip()]

# ---------------------------------------------------------------------------
# HTTPS / Security headers
# ---------------------------------------------------------------------------
SECURE_SSL_REDIRECT = os.environ.get("SECURE_SSL_REDIRECT", "True").lower() in ("true", "1")
SECURE_HSTS_SECONDS = int(os.environ.get("SECURE_HSTS_SECONDS", "31536000")) if SECURE_SSL_REDIRECT else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_SSL_REDIRECT
SECURE_HSTS_PRELOAD = SECURE_SSL_REDIRECT
SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "True").lower() in ("true", "1")
CSRF_COOKIE_SECURE = os.environ.get("CSRF_COOKIE_SECURE", "True").lower() in ("true", "1")
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Fail closed when HTTPS production mode is enabled with placeholder/weak secrets.
if SECURE_SSL_REDIRECT:
    if len(SECRET_KEY) < 32 or SECRET_KEY.startswith(_INSECURE_SECRET_PREFIXES):
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY must be a non-placeholder secret of at least 32 characters "
            "when SECURE_SSL_REDIRECT=True."
        )
    if os.environ["DATABASE_PASSWORD"] in _INSECURE_DB_PASSWORDS:
        raise ImproperlyConfigured(
            "DATABASE_PASSWORD must not use a default/example password when SECURE_SSL_REDIRECT=True."
        )

# ---------------------------------------------------------------------------
# API Documentation — require authentication in production
# ---------------------------------------------------------------------------
SPECTACULAR_SETTINGS = {
    **SPECTACULAR_SETTINGS,  # noqa: F405
    "SERVE_PERMISSIONS": ["rest_framework.permissions.IsAuthenticated"],
}

# ---------------------------------------------------------------------------
# Database — must be configured via environment
# ---------------------------------------------------------------------------
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ["DATABASE_NAME"],
        "USER": os.environ["DATABASE_USER"],
        "PASSWORD": os.environ["DATABASE_PASSWORD"],
        "HOST": os.environ.get("DATABASE_HOST", "localhost"),
        "PORT": os.environ.get("DATABASE_PORT", "5432"),
        "CONN_MAX_AGE": 600,
        "CONN_HEALTH_CHECKS": True,
        "OPTIONS": {
            "connect_timeout": int(os.environ.get("DATABASE_CONNECT_TIMEOUT", "10")),
        },
    }
}
