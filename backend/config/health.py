"""Health check views for operational readiness probes."""

import logging

from django.db import connection
from django.http import HttpRequest, JsonResponse

logger = logging.getLogger("abren_one.health")


def _no_store(response: JsonResponse) -> JsonResponse:
    response["Cache-Control"] = "no-store"
    return response


def health(request: HttpRequest) -> JsonResponse:
    """Lightweight liveness probe — always returns 200 if the process is up."""
    return _no_store(JsonResponse({"status": "ok"}))


def ready(request: HttpRequest) -> JsonResponse:
    """Readiness probe — verifies the database connection is working."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        return _no_store(JsonResponse({"status": "ready"}))
    except Exception:
        logger.warning("Readiness database check failed.", exc_info=True)
        return _no_store(JsonResponse({"status": "unavailable"}, status=503))
