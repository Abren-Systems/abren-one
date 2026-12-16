"""
PostgreSQL test settings for Abren One.

Mirrors ``config.settings.test`` but swaps the in-memory SQLite database for the
PostgreSQL instance started by ``make dev``. SQLite treats ``SELECT ... FOR
UPDATE`` as a no-op and has no procedural triggers, so the inventory and
journal ledgers' locking and immutability guarantees can only be exercised
against PostgreSQL::

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres

``DATABASE_*`` environment variables override the defaults, which match the
credentials baked into ``docker-compose.yml``.
"""

import os

from .test import *  # noqa: F401, F403

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("DATABASE_NAME", "abren_one"),
        "USER": os.environ.get("DATABASE_USER", "abren"),
        "PASSWORD": os.environ.get("DATABASE_PASSWORD", "abren_secret"),
        "HOST": os.environ.get("DATABASE_HOST", "localhost"),
        "PORT": os.environ.get("DATABASE_PORT", "5432"),
    }
}
