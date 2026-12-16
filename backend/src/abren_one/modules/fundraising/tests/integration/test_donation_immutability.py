"""Standing invariants for recorded donations (the source documents behind the GL).

A donation is the document from which a frozen general-ledger entry is derived,
so it must be as immutable as the entry itself: editing it after posting would
leave the ledger describing an amount no document supports. The model layer
refuses single-row rewrites and the ``ImmutableRecordMixin`` refuses the bulk ORM
paths; the PostgreSQL trigger that closes the final gap — raw SQL — is
PostgreSQL-only, so that check carries the ``postgres`` marker and is skipped on
SQLite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from __future__ import annotations

import uuid
from decimal import Decimal
from uuid import UUID

import pytest
from django.db import IntegrityError, connection, transaction

from abren_one.modules.fundraising.application.commands.create_donor import (
    CreateDonorInput,
)
from abren_one.modules.fundraising.application.commands.create_donor import (
    execute as create_donor,
)
from abren_one.modules.fundraising.application.commands.record_donation import (
    RecordDonationInput,
)
from abren_one.modules.fundraising.application.commands.record_donation import (
    execute as record_donation,
)
from abren_one.modules.fundraising.domain.exceptions import ImmutableDonationError
from abren_one.modules.fundraising.models import Donation
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.platform.common.context import ActorType, ExecutionContext

pytestmark = pytest.mark.django_db

requires_postgres = pytest.mark.skipif(
    connection.vendor != "postgresql",
    reason="Database-level immutability triggers are PostgreSQL-only; run with --ds=config.settings.test_postgres.",
)


@pytest.fixture
def fundraising_org() -> tuple[UUID, ExecutionContext]:
    """An active organisation with an admin execution context."""
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )
    org_id = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name="Donation Invariants Org",
            slug=f"donation-inv-{uuid.uuid4().hex[:8]}",
        )
    ).organization_id

    ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid.uuid4(),
        organization_id=org_id,
        actor_role="admin",
        correlation_id=uuid.uuid4(),
    )
    return org_id, ctx


def _record_donation(ctx: ExecutionContext, amount: Decimal) -> Donation:
    donor = create_donor(CreateDonorInput(context=ctx, name=f"Donor {uuid.uuid4().hex[:6]}"))
    donation_id = record_donation(RecordDonationInput(context=ctx, donor_id=donor.donor_id, amount=amount)).donation_id
    return Donation.objects.get(id=donation_id)


def test_bulk_orm_mutation_of_a_donation_is_rejected(fundraising_org: tuple[UUID, ExecutionContext]) -> None:
    """The bulk ORM paths cannot rewrite or erase a recorded donation."""
    _org_id, ctx = fundraising_org
    donation = _record_donation(ctx, Decimal("150.00"))

    with pytest.raises(ImmutableDonationError, match="immutable and cannot be updated"):
        Donation.objects.filter(id=donation.id).update(amount=Decimal("1.00"))

    with pytest.raises(ImmutableDonationError, match="immutable and cannot be deleted"):
        Donation.objects.all().delete()

    donation.refresh_from_db()
    assert donation.amount == Decimal("150.00")


def test_single_row_mutation_of_a_donation_is_rejected(fundraising_org: tuple[UUID, ExecutionContext]) -> None:
    """Saving or deleting a persisted donation instance is refused at the model layer."""
    _org_id, ctx = fundraising_org
    donation = _record_donation(ctx, Decimal("75.00"))

    donation.amount = Decimal("999.00")
    with pytest.raises(ImmutableDonationError):
        donation.save()

    with pytest.raises(ImmutableDonationError):
        donation.delete()

    donation.refresh_from_db()
    assert donation.amount == Decimal("75.00")


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_blocks_raw_sql_rewrites(fundraising_org: tuple[UUID, ExecutionContext]) -> None:
    """Raw SQL against a recorded donation is rejected by the database."""
    _org_id, ctx = fundraising_org
    donation = _record_donation(ctx, Decimal("60.00"))
    donation_id = donation.id

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE fundraising_donations SET amount = 1 WHERE id = %s", [donation_id])

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM fundraising_donations WHERE id = %s", [donation_id])

    assert Donation.objects.get(id=donation_id).amount == Decimal("60.00")
