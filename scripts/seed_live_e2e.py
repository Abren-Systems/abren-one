"""Seed an isolated SQLite database for live-backend Playwright E2E smoke tests."""

from __future__ import annotations

import os
import sys
import uuid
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

    from abren_one.modules.organizations.application.commands import create_organization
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

    root_ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=user.id,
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
        actor_id=user.id,
        organization_id=primary_org.organization_id,
        correlation_id=uuid.uuid4(),
        actor_role="owner",
    )
    secondary_ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=user.id,
        organization_id=secondary_org.organization_id,
        correlation_id=uuid.uuid4(),
        actor_role="owner",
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
