"""Seed an isolated SQLite database for live-backend Playwright E2E smoke tests."""

from __future__ import annotations

import os
import sys
import uuid
from datetime import date
from decimal import Decimal
from pathlib import Path

import django


def _bootstrap_django() -> None:
    root = Path(__file__).resolve().parent.parent
    for entry in (str(root / "backend" / "src"), str(root / "backend")):
        if entry not in sys.path:
            sys.path.insert(0, entry)
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.e2e")
    django.setup()


def seed() -> None:
    """Create deterministic test user, multi-tenant orgs, and paginated programs."""
    _bootstrap_django()

    from django.contrib.auth import get_user_model

    from abren_one.modules.finance.application.commands import create_gl_account, create_journal_entry
    from abren_one.modules.organizations.application.commands import add_member, create_organization
    from abren_one.modules.programs.application.commands import create_program
    from abren_one.platform.common.context import ActorType, ExecutionContext

    user_model = get_user_model()
    user, created = user_model.objects.get_or_create(
        username="e2e_admin",
        defaults={
            "email": "e2e@abren.org",
            "first_name": "E2E",
            "last_name": "Admin",
            "is_staff": True,
        },
    )
    if created:
        user.set_password("E2ePass123!")
        user.save()

    staff_user, staff_created = user_model.objects.get_or_create(
        username="e2e_staff",
        defaults={
            "email": "e2e_staff@abren.org",
            "first_name": "E2E",
            "last_name": "Staff",
            "is_staff": False,
        },
    )
    if staff_created:
        staff_user.set_password("E2ePass123!")
        staff_user.save()

    root_ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=user.pk,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )

    primary_org = create_organization.execute(
        create_organization.CreateOrganizationInput(
            context=root_ctx,
            name="Al Makhtum",
            slug="al-makhtum",
        )
    )
    secondary_org = create_organization.execute(
        create_organization.CreateOrganizationInput(
            context=root_ctx,
            name="Sahel Health Network",
            slug="sahel-health",
        )
    )

    primary_ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=user.pk,
        organization_id=primary_org.organization_id,
        correlation_id=uuid.uuid4(),
        actor_role="owner",
    )
    secondary_ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=user.pk,
        organization_id=secondary_org.organization_id,
        correlation_id=uuid.uuid4(),
        actor_role="owner",
    )

    add_member.execute(
        add_member.AddMemberInput(
            context=primary_ctx,
            user_id=staff_user.pk,
            role="staff",
        )
    )

    bank_acc = create_gl_account.execute(
        create_gl_account.CreateGLAccountInput(
            context=primary_ctx,
            code="1090",
            name="Seeded Operating Bank",
            account_type="asset",
        )
    )
    income_acc = create_gl_account.execute(
        create_gl_account.CreateGLAccountInput(
            context=primary_ctx,
            code="4090",
            name="Seeded Grant Revenue",
            account_type="revenue",
        )
    )

    # Standard chart-of-accounts codes required by the automated GL bridges so the
    # live smoke flows (donation, GRN intake, issue, in-kind, write-off) post their
    # double-entry journals instead of hard-failing on a missing account.
    standard_accounts = [
        ("1010", "Cash and Bank Balances", "asset"),
        ("1200", "Inventory Asset", "asset"),
        ("2010", "Accounts Payable - Goods Clearing", "liability"),
        ("3100", "Donor Revenue - Temporarily Restricted", "revenue"),
        ("3200", "In-Kind Donation Revenue", "revenue"),
        ("5000", "General Operational Expenditure", "expense"),
        ("5100", "Program Relief Expenditure", "expense"),
        ("5800", "Inventory Shrinkage and Spoilage", "expense"),
    ]
    for code, name, account_type in standard_accounts:
        create_gl_account.execute(
            create_gl_account.CreateGLAccountInput(
                context=primary_ctx,
                code=code,
                name=name,
                account_type=account_type,
            )
        )

    create_journal_entry.execute(
        create_journal_entry.CreateJournalEntryInput(
            context=primary_ctx,
            entry_date=date(2026, 3, 15),
            memo="Seeded Draft Grant Receipt",
            lines=[
                create_journal_entry.JournalLineInput(account_id=bank_acc.account_id, debit=Decimal("2500.00")),
                create_journal_entry.JournalLineInput(account_id=income_acc.account_id, credit=Decimal("2500.00")),
            ],
            post_immediately=False,
        )
    )

    program_names = [
        "Emergency Nutrition & Health",
        "Clean Water Access Initiative",
        *[f"Community Resilience Program {idx:02d}" for idx in range(3, 29)],
    ]
    for name in program_names:
        create_program.execute(
            create_program.CreateProgramInput(
                context=primary_ctx,
                name=name,
                description=f"Operational delivery track for {name}",
            )
        )

    create_program.execute(
        create_program.CreateProgramInput(
            context=secondary_ctx,
            name="Regional Clinic Support",
            description="Secondary organization flagship program",
        )
    )


if __name__ == "__main__":
    seed()
