import uuid
from datetime import date
from decimal import Decimal

import pytest
from django.utils import timezone

from abren_one.modules.fundraising.application.commands.activate_grant import (
    ActivateGrantInput,
)
from abren_one.modules.fundraising.application.commands.activate_grant import (
    execute as activate_grant,
)
from abren_one.modules.fundraising.application.commands.award_grant import (
    AwardGrantInput,
)
from abren_one.modules.fundraising.application.commands.award_grant import (
    execute as award_grant,
)
from abren_one.modules.fundraising.application.commands.close_grant import (
    CloseGrantInput,
)
from abren_one.modules.fundraising.application.commands.close_grant import (
    execute as close_grant,
)
from abren_one.modules.fundraising.application.commands.create_donor import (
    CreateDonorInput,
)
from abren_one.modules.fundraising.application.commands.create_donor import (
    execute as create_donor,
)
from abren_one.modules.fundraising.application.commands.create_grant import (
    CreateGrantInput,
)
from abren_one.modules.fundraising.application.commands.create_grant import (
    execute as create_grant,
)
from abren_one.modules.fundraising.application.commands.record_donation import (
    RecordDonationInput,
)
from abren_one.modules.fundraising.application.commands.record_donation import (
    execute as record_donation,
)
from abren_one.modules.fundraising.application.exceptions import (
    DonationNotFoundError,
    FundraisingError,
    GrantMismatchError,
    InactiveDonorError,
    InvalidDonationAmountError,
)
from abren_one.modules.fundraising.application.queries.get_donation import (
    execute as get_donation,
)
from abren_one.modules.fundraising.application.queries.get_donor import (
    execute as get_donor,
)
from abren_one.modules.fundraising.application.queries.get_grant import (
    execute as get_grant,
)
from abren_one.modules.fundraising.application.queries.list_donations import (
    execute as list_donations,
)
from abren_one.modules.fundraising.application.queries.list_donors import (
    execute as list_donors,
)
from abren_one.modules.fundraising.application.queries.list_grants import (
    execute as list_grants,
)
from abren_one.modules.fundraising.domain.value_objects import (
    DonorStatus,
    GrantStatus,
)
from abren_one.modules.fundraising.models import Donation, Donor, Grant
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.modules.programs.public import (
    CreateProgramInput,
    create_program,
)
from abren_one.platform.audit.models import AuditEvent
from abren_one.platform.common.context import ActorType, ExecutionContext
from abren_one.platform.identity.models import User


@pytest.mark.django_db
class TestFundraisingCommandsAndQueries:
    def setup_method(self) -> None:
        self.user = User.objects.create_user(username="fundraiser", password="password")
        self.correlation_id = uuid.uuid4()
        init_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=self.user.id,
            organization_id=None,
            correlation_id=self.correlation_id,
        )
        org_result = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name="Global Aid",
                slug=f"global-aid-{uuid.uuid4().hex[:6]}",
            )
        )
        self.org_id = org_result.organization_id
        self.context = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=self.user.id,
            organization_id=self.org_id,
            correlation_id=self.correlation_id,
            actor_role="admin",
        )

    def test_create_donor_and_audit(self) -> None:
        result = create_donor(
            CreateDonorInput(
                context=self.context,
                name="Acme Foundation",
                donor_type="foundation",
                email="contact@acme.org",
            )
        )
        assert result.donor_id is not None

        donor = get_donor(donor_id=result.donor_id, organization_id=self.org_id)
        assert donor.name == "Acme Foundation"
        assert donor.donor_type == "foundation"
        assert donor.email == "contact@acme.org"
        assert donor.is_active is True

        donors = list_donors(organization_id=self.org_id)
        assert len(donors) == 1
        assert donors[0].id == result.donor_id

        # Verify audit event
        audit = AuditEvent.objects.filter(target_id=result.donor_id, action="fundraising.donor.created").first()
        assert audit is not None
        assert audit.organization_id == self.org_id

    def test_duplicate_donor_name_fails(self) -> None:
        create_donor(CreateDonorInput(context=self.context, name="Alice Walker"))
        with pytest.raises(FundraisingError, match="already exists"):
            create_donor(CreateDonorInput(context=self.context, name="Alice Walker"))

    def test_create_grant_with_program_link(self) -> None:
        # Create program via programs module public API
        prog_result = create_program(
            CreateProgramInput(
                context=self.context,
                name="Emergency Response",
            )
        )
        donor_res = create_donor(CreateDonorInput(context=self.context, name="UN Foundation"))

        grant_res = create_grant(
            CreateGrantInput(
                context=self.context,
                donor_id=donor_res.donor_id,
                title="Disaster Relief Grant",
                reference_code="UN-DR-2026",
                total_amount=Decimal("250000.00"),
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
                program_id=prog_result.program_id,
            )
        )

        grant = get_grant(grant_id=grant_res.grant_id, organization_id=self.org_id)
        assert grant.title == "Disaster Relief Grant"
        assert grant.total_amount == Decimal("250000.00")
        assert grant.program_id == prog_result.program_id
        assert grant.status == GrantStatus.PROPOSED.value

        grants = list_grants(organization_id=self.org_id)
        assert len(grants) == 1
        assert grants[0].id == grant_res.grant_id

    def test_create_grant_invalid_dates_fails(self) -> None:
        donor_res = create_donor(CreateDonorInput(context=self.context, name="Test Donor"))
        with pytest.raises(FundraisingError, match="end_date cannot precede start_date"):
            create_grant(
                CreateGrantInput(
                    context=self.context,
                    donor_id=donor_res.donor_id,
                    title="Invalid Dates Grant",
                    reference_code="INV-DATE-1",
                    total_amount=Decimal("1000.00"),
                    start_date=date(2026, 12, 31),
                    end_date=date(2026, 1, 1),
                )
            )

    def test_create_grant_inactive_donor_fails(self) -> None:
        donor_res = create_donor(CreateDonorInput(context=self.context, name="Inactive Donor"))
        Donor.objects.filter(id=donor_res.donor_id).update(status=DonorStatus.INACTIVE.value)

        with pytest.raises(InactiveDonorError):
            create_grant(
                CreateGrantInput(
                    context=self.context,
                    donor_id=donor_res.donor_id,
                    title="Grant to Inactive",
                    reference_code="INACT-1",
                    total_amount=Decimal("5000.00"),
                    start_date=date(2026, 1, 1),
                    end_date=date(2026, 12, 31),
                )
            )

    def test_record_donation_standalone(self) -> None:
        donor_res = create_donor(CreateDonorInput(context=self.context, name="Generous Benefactor"))
        donation_res = record_donation(
            RecordDonationInput(
                context=self.context,
                donor_id=donor_res.donor_id,
                amount=Decimal("10000.00"),
                currency="USD",
                payment_method="check",
                reference="CHK-9876",
            )
        )
        assert donation_res.donation_id is not None

        donations = list_donations(organization_id=self.org_id)
        assert len(donations) == 1
        assert donations[0].amount == Decimal("10000.00")
        assert donations[0].donor_name == "Generous Benefactor"
        assert donations[0].grant_id is None

        # Verify audit
        audit = AuditEvent.objects.filter(
            target_id=donation_res.donation_id,
            action="fundraising.donation.recorded",
        ).first()
        assert audit is not None
        assert audit.organization_id == self.org_id

    def test_record_donation_linked_to_grant(self) -> None:
        donor_res = create_donor(CreateDonorInput(context=self.context, name="Global Trust"))
        grant_res = create_grant(
            CreateGrantInput(
                context=self.context,
                donor_id=donor_res.donor_id,
                title="WASH Grant",
                reference_code="WASH-2026",
                total_amount=Decimal("50000.00"),
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
            )
        )
        # Transition grant to active via domain commands
        award_grant(AwardGrantInput(context=self.context, grant_id=grant_res.grant_id))
        activate_grant(ActivateGrantInput(context=self.context, grant_id=grant_res.grant_id))

        record_donation(
            RecordDonationInput(
                context=self.context,
                donor_id=donor_res.donor_id,
                grant_id=grant_res.grant_id,
                amount=Decimal("25000.00"),
            )
        )

        donations = list_donations(organization_id=self.org_id)
        assert len(donations) == 1
        assert donations[0].grant_id == grant_res.grant_id
        assert donations[0].amount == Decimal("25000.00")

    def test_record_donation_grant_mismatch_fails(self) -> None:
        donor_a = create_donor(CreateDonorInput(context=self.context, name="Donor A"))
        donor_b = create_donor(CreateDonorInput(context=self.context, name="Donor B"))
        grant = create_grant(
            CreateGrantInput(
                context=self.context,
                donor_id=donor_a.donor_id,
                title="Grant A",
                reference_code="GA-1",
                total_amount=Decimal("1000.00"),
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
            )
        )
        award_grant(AwardGrantInput(context=self.context, grant_id=grant.grant_id))
        activate_grant(ActivateGrantInput(context=self.context, grant_id=grant.grant_id))

        # Try to record donation from Donor B against Donor A's grant
        with pytest.raises(GrantMismatchError):
            record_donation(
                RecordDonationInput(
                    context=self.context,
                    donor_id=donor_b.donor_id,
                    grant_id=grant.grant_id,
                    amount=Decimal("500.00"),
                )
            )

    def test_record_donation_zero_amount_fails(self) -> None:
        donor = create_donor(CreateDonorInput(context=self.context, name="Donor Zero"))
        with pytest.raises(InvalidDonationAmountError):
            record_donation(
                RecordDonationInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    amount=Decimal("0.00"),
                )
            )

    def test_get_donation_query_success_and_tenant_isolation(self) -> None:
        donor = create_donor(CreateDonorInput(context=self.context, name="Generous Donor"))
        donation = record_donation(
            RecordDonationInput(
                context=self.context,
                donor_id=donor.donor_id,
                amount=Decimal("1500.00"),
                currency="USD",
            )
        )

        # 1. Success lookup
        result = get_donation(donation_id=donation.donation_id, organization_id=self.org_id)
        assert result.id == donation.donation_id
        assert result.organization_id == self.org_id
        assert result.donor_name == "Generous Donor"
        assert result.amount == Decimal("1500.00")
        assert result.currency == "USD"

        # 2. Cross-tenant isolation (foreign org ID)
        other_org_id = uuid.uuid4()
        with pytest.raises(DonationNotFoundError, match="not found"):
            get_donation(donation_id=donation.donation_id, organization_id=other_org_id)

        # 3. Nonexistent donation ID
        with pytest.raises(DonationNotFoundError, match="not found"):
            get_donation(donation_id=uuid.uuid4(), organization_id=self.org_id)

    def test_grant_lifecycle_transitions(self) -> None:
        from abren_one.modules.fundraising.domain.exceptions import (
            InvalidStateTransitionError,
        )

        donor = create_donor(
            CreateDonorInput(
                context=self.context,
                name="Lifecycle Grantor",
                donor_type="foundation",
            )
        )
        grant = create_grant(
            CreateGrantInput(
                context=self.context,
                donor_id=donor.donor_id,
                title="Education Capacity Grant",
                reference_code=f"EDU-{uuid.uuid4().hex[:6].upper()}",
                total_amount=Decimal("75000.00"),
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
            )
        )

        # Proposed -> cannot activate directly without award
        with pytest.raises(InvalidStateTransitionError, match="Cannot transition"):
            activate_grant(ActivateGrantInput(context=self.context, grant_id=grant.grant_id))

        # Proposed -> Awarded
        award_res = award_grant(AwardGrantInput(context=self.context, grant_id=grant.grant_id))
        assert award_res.status == "awarded"

        # Awarded -> Active
        act_res = activate_grant(ActivateGrantInput(context=self.context, grant_id=grant.grant_id))
        assert act_res.status == "active"

        # Active -> Closed
        close_res = close_grant(CloseGrantInput(context=self.context, grant_id=grant.grant_id))
        assert close_res.status == "closed"

        # Closed -> cannot award or activate again
        with pytest.raises(InvalidStateTransitionError, match="Cannot transition"):
            award_grant(AwardGrantInput(context=self.context, grant_id=grant.grant_id))

    def test_list_donations_supports_all_filters_and_search(self) -> None:
        donor_a = create_donor(CreateDonorInput(context=self.context, name="Alpha Donor"))
        donor_b = create_donor(CreateDonorInput(context=self.context, name="Beta Donor"))
        grant = Grant.objects.create(
            organization_id=self.org_id,
            donor_id=donor_a.donor_id,
            title="Filter Grant",
            reference_code="FILT-1",
            total_amount=Decimal("1000.00"),
            start_date=date(2026, 1, 1),
            end_date=date(2026, 12, 31),
        )
        received_at = timezone.now()
        Donation.objects.create(
            organization_id=self.org_id,
            donor_id=donor_a.donor_id,
            grant_id=grant.id,
            amount=Decimal("100.00"),
            received_at=received_at,
            payment_method="cash",
            status="confirmed",
            reference="REF-ALPHA",
        )
        Donation.objects.create(
            organization_id=self.org_id,
            donor_id=donor_b.donor_id,
            amount=Decimal("200.00"),
            received_at=received_at,
            payment_method="check",
            status="received",
            reference="REF-BETA",
        )

        by_donor = list_donations(organization_id=self.org_id, donor_id=donor_a.donor_id)
        assert len(by_donor) == 1
        assert by_donor[0].donor_name == "Alpha Donor"

        by_grant = list_donations(organization_id=self.org_id, grant_id=grant.id)
        assert len(by_grant) == 1
        assert by_grant[0].grant_id == grant.id

        by_method = list_donations(organization_id=self.org_id, payment_method="check")
        assert len(by_method) == 1
        assert by_method[0].payment_method == "check"

        by_status = list_donations(organization_id=self.org_id, status="confirmed")
        assert len(by_status) == 1
        assert by_status[0].status == "confirmed"

        by_donor_name = list_donations(organization_id=self.org_id, search="Alpha")
        assert len(by_donor_name) == 1
        assert by_donor_name[0].donor_name == "Alpha Donor"

        by_reference = list_donations(organization_id=self.org_id, search="REF-BETA")
        assert len(by_reference) == 1
        assert by_reference[0].amount == Decimal("200.00")

    def test_list_grants_supports_all_filters_and_search(self) -> None:
        donor_a = create_donor(CreateDonorInput(context=self.context, name="Grant Alpha Donor"))
        donor_b = create_donor(CreateDonorInput(context=self.context, name="Grant Beta Donor"))
        grant_a = Grant.objects.create(
            organization_id=self.org_id,
            donor_id=donor_a.donor_id,
            title="Alpha Grant",
            reference_code="GR-ALPHA",
            total_amount=Decimal("5000.00"),
            start_date=date(2026, 1, 1),
            end_date=date(2026, 12, 31),
            status="active",
        )
        Grant.objects.create(
            organization_id=self.org_id,
            donor_id=donor_b.donor_id,
            title="Beta Grant",
            reference_code="GR-BETA",
            total_amount=Decimal("7000.00"),
            start_date=date(2026, 2, 1),
            end_date=date(2026, 11, 30),
            status="proposed",
        )

        by_donor = list_grants(organization_id=self.org_id, donor_id=donor_a.donor_id)
        assert len(by_donor) == 1
        assert by_donor[0].id == grant_a.id

        by_status = list_grants(organization_id=self.org_id, status="proposed")
        assert len(by_status) == 1
        assert by_status[0].title == "Beta Grant"

        by_title = list_grants(organization_id=self.org_id, search="Alpha")
        assert len(by_title) == 1
        assert by_title[0].title == "Alpha Grant"

        by_reference = list_grants(organization_id=self.org_id, search="GR-BETA")
        assert len(by_reference) == 1
        assert by_reference[0].title == "Beta Grant"

    def test_create_grant_guard_branches(self) -> None:
        from django.apps import apps

        from abren_one.modules.fundraising.domain.exceptions import DonorNotFoundError

        no_org_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=self.user.id,
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(FundraisingError, match="Organization context is required"):
            create_grant(
                CreateGrantInput(
                    context=no_org_ctx,
                    donor_id=uuid.uuid4(),
                    title="No Org",
                    reference_code="NO-ORG",
                    total_amount=Decimal("100.00"),
                    start_date=date(2026, 1, 1),
                    end_date=date(2026, 12, 31),
                )
            )

        donor = create_donor(CreateDonorInput(context=self.context, name="Grant Branch Donor"))

        # Unknown donor
        with pytest.raises(DonorNotFoundError):
            create_grant(
                CreateGrantInput(
                    context=self.context,
                    donor_id=uuid.uuid4(),
                    title="Missing Donor",
                    reference_code="MD-1",
                    total_amount=Decimal("100.00"),
                    start_date=date(2026, 1, 1),
                    end_date=date(2026, 12, 31),
                )
            )

        # Duplicate reference code
        create_grant(
            CreateGrantInput(
                context=self.context,
                donor_id=donor.donor_id,
                title="First Grant",
                reference_code="DUP-REF-1",
                total_amount=Decimal("100.00"),
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
            )
        )
        with pytest.raises(FundraisingError, match="already exists"):
            create_grant(
                CreateGrantInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    title="Second Grant",
                    reference_code="DUP-REF-1",
                    total_amount=Decimal("100.00"),
                    start_date=date(2026, 1, 1),
                    end_date=date(2026, 12, 31),
                )
            )

        # Nonexistent program
        with pytest.raises(FundraisingError, match="Program .* not found"):
            create_grant(
                CreateGrantInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    title="Bad Program Grant",
                    reference_code="BP-1",
                    total_amount=Decimal("100.00"),
                    start_date=date(2026, 1, 1),
                    end_date=date(2026, 12, 31),
                    program_id=uuid.uuid4(),
                )
            )

        # Inactive program
        prog = create_program(CreateProgramInput(context=self.context, name="Closed Program"))
        apps.get_model("programs", "Program").objects.filter(id=prog.program_id).update(status="completed")
        with pytest.raises(FundraisingError, match="inactive program"):
            create_grant(
                CreateGrantInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    title="Inactive Program Grant",
                    reference_code="IP-1",
                    total_amount=Decimal("100.00"),
                    start_date=date(2026, 1, 1),
                    end_date=date(2026, 12, 31),
                    program_id=prog.program_id,
                )
            )

        # Inactive organization
        apps.get_model("organizations", "Organization").objects.filter(id=self.org_id).update(status="suspended")
        with pytest.raises(FundraisingError, match="inactive or suspended organization"):
            create_grant(
                CreateGrantInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    title="Frozen Org Grant",
                    reference_code="FO-1",
                    total_amount=Decimal("100.00"),
                    start_date=date(2026, 1, 1),
                    end_date=date(2026, 12, 31),
                )
            )

    def test_record_donation_guard_branches(self) -> None:
        from django.apps import apps

        from abren_one.modules.fundraising.domain.exceptions import (
            DonorNotFoundError,
            GrantNotFoundError,
        )

        no_org_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=self.user.id,
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(FundraisingError, match="Organization context is required"):
            record_donation(RecordDonationInput(context=no_org_ctx, donor_id=uuid.uuid4(), amount=Decimal("50.00")))

        # Unknown donor
        with pytest.raises(DonorNotFoundError):
            record_donation(RecordDonationInput(context=self.context, donor_id=uuid.uuid4(), amount=Decimal("50.00")))

        donor = create_donor(CreateDonorInput(context=self.context, name="Donation Branch Donor"))

        # Unknown grant
        with pytest.raises(GrantNotFoundError):
            record_donation(
                RecordDonationInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    grant_id=uuid.uuid4(),
                    amount=Decimal("50.00"),
                )
            )

        # Inactive/proposed grant
        grant = create_grant(
            CreateGrantInput(
                context=self.context,
                donor_id=donor.donor_id,
                title="Proposed Grant",
                reference_code="PROP-DON-1",
                total_amount=Decimal("1000.00"),
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
            )
        )
        with pytest.raises(FundraisingError, match="inactive or closed grant"):
            record_donation(
                RecordDonationInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    grant_id=grant.grant_id,
                    amount=Decimal("50.00"),
                )
            )

        # Nonexistent program
        with pytest.raises(FundraisingError, match="Program .* not found"):
            record_donation(
                RecordDonationInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    program_id=uuid.uuid4(),
                    amount=Decimal("50.00"),
                )
            )

        # Inactive program
        prog = create_program(CreateProgramInput(context=self.context, name="Inactive Don Program"))
        apps.get_model("programs", "Program").objects.filter(id=prog.program_id).update(status="completed")
        with pytest.raises(FundraisingError, match="inactive program"):
            record_donation(
                RecordDonationInput(
                    context=self.context,
                    donor_id=donor.donor_id,
                    program_id=prog.program_id,
                    amount=Decimal("50.00"),
                )
            )

        # Inactive organization
        apps.get_model("organizations", "Organization").objects.filter(id=self.org_id).update(status="suspended")
        with pytest.raises(FundraisingError, match="inactive or suspended organization"):
            record_donation(RecordDonationInput(context=self.context, donor_id=donor.donor_id, amount=Decimal("50.00")))
