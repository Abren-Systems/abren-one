import uuid
from decimal import Decimal

import pytest

from abren_one.modules.beneficiaries.application.commands.record_service_delivery import (
    RecordServiceDeliveryInput,
)
from abren_one.modules.beneficiaries.application.commands.record_service_delivery import (
    execute as record_service_delivery,
)
from abren_one.modules.beneficiaries.application.commands.register_beneficiary import (
    RegisterBeneficiaryInput,
)
from abren_one.modules.beneficiaries.application.commands.register_beneficiary import (
    execute as register_beneficiary,
)
from abren_one.modules.beneficiaries.application.commands.update_beneficiary import (
    UpdateBeneficiaryInput,
)
from abren_one.modules.beneficiaries.application.commands.update_beneficiary import (
    execute as update_beneficiary,
)
from abren_one.modules.beneficiaries.application.exceptions import (
    BeneficiaryError,
    BeneficiaryNotFoundError,
    InactiveBeneficiaryError,
    InvalidBeneficiaryTransitionError,
    ServiceDeliveryNotFoundError,
)
from abren_one.modules.beneficiaries.application.queries.get_beneficiary import (
    execute as get_beneficiary,
)
from abren_one.modules.beneficiaries.application.queries.get_service_delivery import (
    execute as get_service_delivery,
)
from abren_one.modules.beneficiaries.application.queries.list_beneficiaries import (
    execute as list_beneficiaries,
)
from abren_one.modules.beneficiaries.application.queries.list_service_deliveries import (
    execute as list_service_deliveries,
)
from abren_one.modules.beneficiaries.domain.value_objects import (
    BeneficiaryStatus,
    BeneficiaryType,
    ServiceType,
)
from abren_one.modules.beneficiaries.models import Beneficiary
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.modules.programs.public import (
    CreateProgramInput,
    CreateProjectActivityInput,
    CreateProjectInput,
    create_program,
    create_project,
    create_project_activity,
)
from abren_one.platform.audit.models import AuditEvent
from abren_one.platform.common.context import ActorType, ExecutionContext


@pytest.mark.django_db
class TestBeneficiaryCommandsAndQueries:
    def test_register_and_query_beneficiary(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org = create_organization(CreateOrganizationInput(context=init_ctx, name="Aide Org", slug="aide-org"))
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        res = register_beneficiary(
            RegisterBeneficiaryInput(
                context=ctx,
                beneficiary_type=BeneficiaryType.INDIVIDUAL.value,
                identification_number="NAT-12345",
                first_name="Amina",
                last_name="Diallo",
                gender="female",
                contact_phone="+251911000000",
            )
        )
        assert res.beneficiary_id is not None

        details = get_beneficiary(
            organization_id=org.organization_id,
            beneficiary_id=res.beneficiary_id,
        )
        assert details.first_name == "Amina"
        assert details.last_name == "Diallo"
        assert details.display_name == "Amina Diallo"
        assert details.identification_number == "NAT-12345"
        assert details.is_active is True

        # Duplicate ID number in same org fails
        with pytest.raises(BeneficiaryError, match="already exists"):
            register_beneficiary(
                RegisterBeneficiaryInput(
                    context=ctx,
                    identification_number="NAT-12345",
                    first_name="Duplicate",
                )
            )

        # Audit event recorded
        audit = AuditEvent.objects.filter(
            action="beneficiary.registered",
            target_id=res.beneficiary_id,
        ).first()
        assert audit is not None
        assert audit.organization_id == org.organization_id

        # List query
        b_list = list_beneficiaries(organization_id=org.organization_id)
        assert len(b_list) == 1
        assert b_list[0].id == res.beneficiary_id

    def test_update_beneficiary_lifecycle(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org = create_organization(CreateOrganizationInput(context=init_ctx, name="Aid Org 2", slug="aid-org-2"))
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        res = register_beneficiary(
            RegisterBeneficiaryInput(
                context=ctx,
                beneficiary_type=BeneficiaryType.HOUSEHOLD.value,
                household_name="Diallo Family",
            )
        )

        # Update details
        upd = update_beneficiary(
            UpdateBeneficiaryInput(
                context=ctx,
                beneficiary_id=res.beneficiary_id,
                household_name="The Diallo Household",
                status=BeneficiaryStatus.GRADUATED.value,
            )
        )
        assert upd.status == BeneficiaryStatus.GRADUATED.value

        details = get_beneficiary(
            organization_id=org.organization_id,
            beneficiary_id=res.beneficiary_id,
        )
        assert details.household_name == "The Diallo Household"
        assert details.display_name == "The Diallo Household"
        assert details.status == BeneficiaryStatus.GRADUATED.value

        # Archive beneficiary
        update_beneficiary(
            UpdateBeneficiaryInput(
                context=ctx,
                beneficiary_id=res.beneficiary_id,
                status=BeneficiaryStatus.ARCHIVED.value,
            )
        )

        # Transition from terminal ARCHIVED to ACTIVE fails
        with pytest.raises(InvalidBeneficiaryTransitionError):
            update_beneficiary(
                UpdateBeneficiaryInput(
                    context=ctx,
                    beneficiary_id=res.beneficiary_id,
                    status=BeneficiaryStatus.ACTIVE.value,
                )
            )

    def test_record_service_delivery_with_program_and_activity(self) -> None:
        from datetime import date

        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org = create_organization(CreateOrganizationInput(context=init_ctx, name="Aid Org 3", slug="aid-org-3"))
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        prog = create_program(CreateProgramInput(context=ctx, name="Emergency Nutrition"))
        proj = create_project(
            CreateProjectInput(
                context=ctx,
                program_id=prog.program_id,
                name="Food Kit Distribution",
            )
        )
        act = create_project_activity(
            CreateProjectActivityInput(
                context=ctx,
                project_id=proj.project_id,
                name="Distribution Day 1",
            )
        )

        ben = register_beneficiary(
            RegisterBeneficiaryInput(
                context=ctx,
                first_name="Fatima",
                last_name="Ali",
            )
        )

        # Record delivery
        deliv = record_service_delivery(
            RecordServiceDeliveryInput(
                context=ctx,
                beneficiary_id=ben.beneficiary_id,
                service_type=ServiceType.FOOD_ASSISTANCE.value,
                delivery_date=date(2026, 3, 1),
                quantity=Decimal("50.00"),
                unit="kg",
                program_id=prog.program_id,
                activity_id=act.activity_id,
                notes="Standard food ration",
            )
        )
        assert deliv.delivery_id is not None

        # Query detail
        deliv_details = get_service_delivery(
            organization_id=org.organization_id,
            delivery_id=deliv.delivery_id,
        )
        assert deliv_details.service_type == ServiceType.FOOD_ASSISTANCE.value
        assert deliv_details.quantity == Decimal("50.00")
        assert deliv_details.unit == "kg"
        assert deliv_details.beneficiary_name == "Fatima Ali"
        assert deliv_details.program_id == prog.program_id
        assert deliv_details.activity_id == act.activity_id

        # Query list
        deliveries = list_service_deliveries(
            organization_id=org.organization_id,
            beneficiary_id=ben.beneficiary_id,
        )
        assert len(deliveries) == 1
        assert deliveries[0].id == deliv.delivery_id

        # Negative delivery quantity fails
        with pytest.raises(BeneficiaryError, match="non-negative"):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=ctx,
                    beneficiary_id=ben.beneficiary_id,
                    service_type=ServiceType.FOOD_ASSISTANCE.value,
                    delivery_date=date(2026, 3, 1),
                    quantity=Decimal("-5.00"),
                )
            )

        # Service delivery to inactive/suspended beneficiary fails
        update_beneficiary(
            UpdateBeneficiaryInput(
                context=ctx,
                beneficiary_id=ben.beneficiary_id,
                status=BeneficiaryStatus.SUSPENDED.value,
            )
        )
        with pytest.raises(InactiveBeneficiaryError):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=ctx,
                    beneficiary_id=ben.beneficiary_id,
                    service_type=ServiceType.FOOD_ASSISTANCE.value,
                    delivery_date=date(2026, 3, 1),
                )
            )

    def test_not_found_errors_on_invalid_id(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org = create_organization(CreateOrganizationInput(context=init_ctx, name="Aid Org 4", slug="aid-org-4"))

        with pytest.raises(BeneficiaryNotFoundError):
            get_beneficiary(organization_id=org.organization_id, beneficiary_id=uuid.uuid4())

        with pytest.raises(ServiceDeliveryNotFoundError):
            get_service_delivery(organization_id=org.organization_id, delivery_id=uuid.uuid4())


@pytest.fixture
def org_context() -> tuple[uuid.UUID, ExecutionContext]:
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )
    org = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name=f"Aide Org {uuid.uuid4().hex[:6]}",
            slug=f"aide-org-{uuid.uuid4().hex[:6]}",
        )
    )
    ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid.uuid4(),
        organization_id=org.organization_id,
        correlation_id=uuid.uuid4(),
        actor_role="admin",
    )
    return org.organization_id, ctx


@pytest.mark.django_db
class TestUpdateBeneficiaryCommand:
    """Covers every branch of the update-beneficiary command."""

    def test_missing_org_context_rejected(self) -> None:
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(BeneficiaryError, match="Organization context is required"):
            update_beneficiary(UpdateBeneficiaryInput(context=ctx, beneficiary_id=uuid.uuid4(), first_name="Ghost"))

    def test_beneficiary_not_found_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        with pytest.raises(BeneficiaryNotFoundError, match="not found"):
            update_beneficiary(UpdateBeneficiaryInput(context=ctx, beneficiary_id=uuid.uuid4(), first_name="Ghost"))

    def test_updates_optional_fields(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        ben = register_beneficiary(RegisterBeneficiaryInput(context=ctx, first_name="Original", last_name="Name"))

        update_beneficiary(
            UpdateBeneficiaryInput(
                context=ctx,
                beneficiary_id=ben.beneficiary_id,
                first_name="Updated",
                last_name="Person",
                household_name="Updated Household",
                vulnerability_level="high",
                contact_phone="+251911000111",
                contact_address="Addis Ababa",
                notes="Follow-up scheduled",
            )
        )

        stored = Beneficiary.objects.get(id=ben.beneficiary_id)
        assert stored.first_name == "Updated"
        assert stored.last_name == "Person"
        assert stored.household_name == "Updated Household"
        assert stored.vulnerability_level == "high"
        assert stored.contact_phone == "+251911000111"
        assert stored.contact_address == "Addis Ababa"
        assert stored.notes == "Follow-up scheduled"

    def test_invalid_status_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        ben = register_beneficiary(RegisterBeneficiaryInput(context=ctx, first_name="Status"))

        with pytest.raises(BeneficiaryError, match="Invalid beneficiary status"):
            update_beneficiary(UpdateBeneficiaryInput(context=ctx, beneficiary_id=ben.beneficiary_id, status="bogus"))


@pytest.mark.django_db
class TestRecordServiceDeliveryGuardBranches:
    """Covers guard branches of the record-service-delivery command."""

    def test_guard_branches(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        from datetime import date

        from django.apps import apps

        _, ctx = org_context
        no_org_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        # Missing org context
        with pytest.raises(BeneficiaryError, match="Organization context is required"):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=no_org_ctx,
                    beneficiary_id=uuid.uuid4(),
                    service_type=ServiceType.FOOD_ASSISTANCE.value,
                    delivery_date=date(2026, 3, 1),
                )
            )

        # Beneficiary not found
        with pytest.raises(BeneficiaryNotFoundError):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=ctx,
                    beneficiary_id=uuid.uuid4(),
                    service_type=ServiceType.FOOD_ASSISTANCE.value,
                    delivery_date=date(2026, 3, 1),
                )
            )

        ben = register_beneficiary(RegisterBeneficiaryInput(context=ctx, first_name="Guard"))

        # Invalid service type
        with pytest.raises(BeneficiaryError, match="Invalid service type"):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=ctx,
                    beneficiary_id=ben.beneficiary_id,
                    service_type="invalid_service",
                    delivery_date=date(2026, 3, 1),
                )
            )

        # Invalid delivery status
        with pytest.raises(BeneficiaryError, match="Invalid delivery status"):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=ctx,
                    beneficiary_id=ben.beneficiary_id,
                    service_type=ServiceType.FOOD_ASSISTANCE.value,
                    delivery_date=date(2026, 3, 1),
                    status="unknown_status",
                )
            )

        # Inactive program
        prog = create_program(CreateProgramInput(context=ctx, name="Inactive Program"))
        apps.get_model("programs", "Program").objects.filter(id=prog.program_id).update(status="completed")
        with pytest.raises(BeneficiaryError, match="inactive program"):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=ctx,
                    beneficiary_id=ben.beneficiary_id,
                    service_type=ServiceType.FOOD_ASSISTANCE.value,
                    delivery_date=date(2026, 3, 1),
                    program_id=prog.program_id,
                )
            )

        # Nonexistent activity
        with pytest.raises(BeneficiaryError, match="Activity .* not found"):
            record_service_delivery(
                RecordServiceDeliveryInput(
                    context=ctx,
                    beneficiary_id=ben.beneficiary_id,
                    service_type=ServiceType.FOOD_ASSISTANCE.value,
                    delivery_date=date(2026, 3, 1),
                    activity_id=uuid.uuid4(),
                )
            )
