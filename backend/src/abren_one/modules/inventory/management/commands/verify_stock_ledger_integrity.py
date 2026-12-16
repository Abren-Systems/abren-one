"""Verify the stock ledger's invariants against a live database.

Promotes the standing inventory ledger-invariant suite into a command that can
run in staging or production — by hand, or from a cron / health probe. It exits
non-zero when any organisation's stock ledger is inconsistent, so a scheduler
can alert on the exit code.

    uv run python backend/manage.py verify_stock_ledger_integrity --settings=config.settings.production
    uv run python backend/manage.py verify_stock_ledger_integrity --organization <uuid>
"""

from __future__ import annotations

import uuid
from typing import Any
from uuid import UUID

from django.core.management.base import BaseCommand, CommandError, CommandParser

from abren_one.modules.inventory.application.queries.verify_stock_ledger_integrity import execute
from abren_one.modules.inventory.models import StockLedgerEntry
from abren_one.platform.common.context import ActorType, ExecutionContext


class Command(BaseCommand):
    help = "Verify that the stock ledger and its balance projection are internally consistent."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument(
            "--organization",
            help="Verify a single organisation by UUID. Defaults to every organisation with ledger activity.",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        organization_ids = self._resolve_organizations(options["organization"])

        if not organization_ids:
            self.stdout.write("No organisations have ledger activity; nothing to verify.")
            return

        unhealthy = 0
        for organization_id in organization_ids:
            report = execute(
                ExecutionContext(
                    actor_type=ActorType.SYSTEM,
                    actor_id=None,
                    organization_id=organization_id,
                    correlation_id=uuid.uuid4(),
                )
            )
            if report.is_healthy:
                self.stdout.write(f"OK   {organization_id} ({report.balances_checked} balances checked)")
                continue

            unhealthy += 1
            self.stderr.write(f"FAIL {organization_id} ({report.balances_checked} balances checked)")
            for violation in report.violations:
                self.stderr.write(f"       [{violation.kind}] {violation.detail}")

        if unhealthy:
            raise CommandError(f"{unhealthy} organisation(s) have an inconsistent stock ledger.")

        self.stdout.write(
            self.style.SUCCESS(f"Stock ledger integrity verified for {len(organization_ids)} organisation(s).")
        )

    @staticmethod
    def _resolve_organizations(raw: str | None) -> list[UUID]:
        if raw is None:
            return list(
                StockLedgerEntry.objects.order_by("organization_id")
                .values_list("organization_id", flat=True)
                .distinct()
            )
        try:
            return [UUID(raw)]
        except ValueError as exc:
            raise CommandError(f"--organization must be a UUID, received {raw!r}.") from exc
