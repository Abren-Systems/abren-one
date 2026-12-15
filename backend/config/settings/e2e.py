"""
End-to-end live Playwright settings for Abren One.

Uses an isolated SQLite database path supplied via E2E_DB_PATH, fast password
hashing, and local HTTP origin trust for the Vite proxy.
"""

import os

from .base import *  # noqa: F401, F403

DEBUG = False

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "django-insecure-e2e-key-do-not-use-in-production")  # noqa: S105

ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

_fe_port = os.environ.get("PLAYWRIGHT_PORT", "15173")
CSRF_TRUSTED_ORIGINS = [
    f"http://127.0.0.1:{_fe_port}",
    f"http://localhost:{_fe_port}",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
]

SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": os.environ.get("E2E_DB_PATH", str(BASE_DIR / "e2e.sqlite3")),  # noqa: F405
    }
}

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

# Static files storage for live E2E without collected staticfiles directory
MIDDLEWARE = [m for m in MIDDLEWARE if m != "whitenoise.middleware.WhiteNoiseMiddleware"]  # noqa: F405
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
    },
}

REST_FRAMEWORK = {
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_THROTTLE_CLASSES": [],
}
