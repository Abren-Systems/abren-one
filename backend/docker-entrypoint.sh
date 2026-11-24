#!/usr/bin/env bash
set -eo pipefail

echo "==> Starting Abren One Backend..."

# Wait for database if DATABASE_HOST is set
if [ -n "${DATABASE_HOST:-}" ]; then
  echo "==> Waiting for PostgreSQL at ${DATABASE_HOST}:${DATABASE_PORT:-5432}..."
  python - <<'EOF'
import os
import socket
import sys
import time

host = os.environ.get("DATABASE_HOST", "localhost")
port = int(os.environ.get("DATABASE_PORT", "5432"))
timeout = int(os.environ.get("DATABASE_WAIT_TIMEOUT", "30"))

start_time = time.time()
while True:
    try:
        with socket.create_connection((host, port), timeout=2):
            print(f"==> Database port {host}:{port} is reachable!")
            sys.exit(0)
    except (OSError, socket.error):
        if time.time() - start_time > timeout:
            print(f"ERROR: Timed out waiting for database at {host}:{port} after {timeout}s", file=sys.stderr)
            sys.exit(1)
        time.sleep(1)
EOF
fi

# Run database migrations if RUN_MIGRATIONS is true (default: true)
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "==> Applying database migrations..."
  python backend/manage.py migrate --noinput
fi

# Collect static files if COLLECT_STATIC is true (default: true)
if [ "${COLLECT_STATIC:-true}" = "true" ]; then
  echo "==> Collecting static assets..."
  python backend/manage.py collectstatic --noinput
fi

echo "==> Executing application process: $@"
exec "$@"
