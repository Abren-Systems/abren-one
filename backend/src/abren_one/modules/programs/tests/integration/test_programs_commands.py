import uuid
from datetime import date

import pytest

from abren_one.modules.organizations.public import (
    CreateOrganizationInput as CreateOrgInput,
)
from abren_one.modules.organizations.public import (
    create_organization,
)
from abren_one.modules.programs.application.commands.create_program import (
    CreateProgramInput,
)
from abren_one.modules.programs.application.commands.create_program import (
    execute as create_program,
)
from abren_one.modules.programs.application.commands.create_project import (
    CreateProjectInput,
)
from abren_one.modules.programs.application.commands.create_project import (
    execute as create_project,
)
from abren_one.modules.programs.application.commands.create_project_activity import (
    CreateProjectActivityInput,
)
from abren_one.modules.programs.application.commands.create_project_activity import (
    execute as create_project_activity,
)
from abren_one.modules.programs.application.commands.update_program import (
    UpdateProgramInput,
)
from abren_one.modules.programs.application.commands.update_program import (
    execute as update_program,
)
from abren_one.modules.programs.application.commands.update_project import (
    UpdateProjectInput,
)
from abren_one.modules.programs.application.commands.update_project import (
    execute as update_project,
)
from abren_one.modules.programs.application.commands.update_project_activity import (
    UpdateProjectActivityInput,
)
from abren_one.modules.programs.application.commands.update_project_activity import (
    execute as update_project_activity,
)
from abren_one.modules.programs.application.exceptions import (
    InvalidProgramTransitionError,
    InvalidProjectActivityTransitionError,
    InvalidProjectTransitionError,
    ProgramError,
    ProgramNotFoundError,
    ProjectActivityNotFoundError,
    ProjectNotFoundError,
)
from abren_one.modules.programs.application.queries.get_program import (
    execute as get_program,
)
from abren_one.modules.programs.application.queries.get_project import (
    execute as get_project,
)
from abren_one.modules.programs.application.queries.get_project_activity import (
    execute as get_project_activity,
)
from abren_one.modules.programs.application.queries.list_programs import (
    execute as list_programs,
)
from abren_one.modules.programs.application.queries.list_project_activities import (
    execute as list_project_activities,
)
from abren_one.modules.programs.application.queries.list_projects import (
    execute as list_projects,
)
from abren_one.modules.programs.domain.value_objects import (
    ProgramStatus,
    ProjectActivityStatus,
    ProjectStatus,
)
from abren_one.modules.programs.models import Program, Project, ProjectActivity
from abren_one.platform.audit.models import AuditEvent
from abren_one.platform.common.context import ActorType, ExecutionContext
from abren_one.platform.identity.models import User


@pytest.mark.django_db
class TestProgramsCommandsAndQueries:
    def test_create_program_and_audit(self) -> None:
        user = User.objects.create_user(username="program_mgr", password="password")
        correlation_id = uuid.uuid4()
        init_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=user.id,
            organization_id=None,
            correlation_id=correlation_id,
        )
        org_result = create_organization(CreateOrgInput(context=init_ctx, name="Health NGO", slug="health-ngo"))

        context = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=user.id,
            organization_id=org_result.organization_id,
            correlation_id=correlation_id,
            actor_role="admin",
        )

        result = create_program(
            CreateProgramInput(
                context=context,
                name="Maternal Health Initiative",
                description="Supporting maternal healthcare across clinics.",
            )
        )

        details = get_program(organization_id=org_result.organization_id, program_id=result.program_id)
        assert details.name == "Maternal Health Initiative"
        assert details.is_active is True

        programs = list_programs(organization_id=org_result.organization_id)
        assert len(programs) == 1
        assert programs[0].id == result.program_id

        # Verify audit trail
        audit = AuditEvent.objects.filter(target_id=result.program_id).first()
        assert audit is not None
        assert audit.action == "program.created"
        assert audit.organization_id == org_result.organization_id

    def test_duplicate_program_name_in_same_org_fails(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org_result = create_organization(CreateOrgInput(context=init_ctx, name="Edu NGO", slug="edu-ngo"))
        context = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_result.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        create_program(CreateProgramInput(context=context, name="Literacy 2026"))
        with pytest.raises(ProgramError, match="already exists"):
            create_program(CreateProgramInput(context=context, name="Literacy 2026"))

    def test_program_in_different_org_not_found(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org_a = create_organization(CreateOrgInput(context=init_ctx, name="Org A", slug="prog-org-a"))
        org_b = create_organization(CreateOrgInput(context=init_ctx, name="Org B", slug="prog-org-b"))

        ctx_a = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_a.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        prog = create_program(CreateProgramInput(context=ctx_a, name="Org A Program"))

        # Org B should not find Org A's program (fail-closed tenant isolation)
        with pytest.raises(ProgramNotFoundError):
            get_program(organization_id=org_b.organization_id, program_id=prog.program_id)

    def test_update_program_and_status_transitions(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org = create_organization(CreateOrgInput(context=init_ctx, name="Prog Org", slug="prog-update-org"))
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        prog = create_program(CreateProgramInput(context=ctx, name="Initial Name"))
        assert prog.program_id is not None

        # Valid update
        updated = update_program(
            UpdateProgramInput(
                context=ctx,
                program_id=prog.program_id,
                name="Updated Name",
                description="New desc",
                status=ProgramStatus.COMPLETED.value,
            )
        )
        assert updated.status == ProgramStatus.COMPLETED.value

        details = get_program(organization_id=org.organization_id, program_id=prog.program_id)
        assert details.name == "Updated Name"
        assert details.description == "New desc"
        assert details.status == ProgramStatus.COMPLETED.value

        # Invalid transition: COMPLETED -> ACTIVE
        with pytest.raises(InvalidProgramTransitionError):
            update_program(
                UpdateProgramInput(
                    context=ctx,
                    program_id=prog.program_id,
                    status=ProgramStatus.ACTIVE.value,
                )
            )

    def test_project_lifecycle_and_queries(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org = create_organization(CreateOrgInput(context=init_ctx, name="Project Org", slug="proj-org"))
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        prog = create_program(CreateProgramInput(context=ctx, name="Main Program"))

        # Create project
        proj = create_project(
            CreateProjectInput(
                context=ctx,
                program_id=prog.program_id,
                name="Phase 1 Clinic Build",
                description="Construction",
                budget_currency="USD",
            )
        )
        assert proj.project_id is not None

        # Duplicate project name in same program fails
        with pytest.raises(ProgramError, match="already exists"):
            create_project(
                CreateProjectInput(
                    context=ctx,
                    program_id=prog.program_id,
                    name="Phase 1 Clinic Build",
                )
            )

        # Get and list projects
        details = get_project(organization_id=org.organization_id, project_id=proj.project_id)
        assert details.name == "Phase 1 Clinic Build"
        assert details.status == ProjectStatus.PLANNING.value

        projects = list_projects(organization_id=org.organization_id, program_id=prog.program_id)
        assert len(projects) == 1
        assert projects[0].id == proj.project_id

        # Update project status
        upd = update_project(
            UpdateProjectInput(
                context=ctx,
                project_id=proj.project_id,
                status=ProjectStatus.IN_PROGRESS.value,
            )
        )
        assert upd.status == ProjectStatus.IN_PROGRESS.value

        # Invalid transition: IN_PROGRESS -> PLANNING
        with pytest.raises(InvalidProjectTransitionError):
            update_project(
                UpdateProjectInput(
                    context=ctx,
                    project_id=proj.project_id,
                    status=ProjectStatus.PLANNING.value,
                )
            )

        # Not found query
        with pytest.raises(ProjectNotFoundError):
            get_project(organization_id=org.organization_id, project_id=uuid.uuid4())

    def test_activity_lifecycle_and_queries(self) -> None:
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org = create_organization(CreateOrgInput(context=init_ctx, name="Activity Org", slug="act-org"))
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org.organization_id,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        prog = create_program(CreateProgramInput(context=ctx, name="Act Program"))
        proj = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Act Project"))

        # Create activity
        act = create_project_activity(
            CreateProjectActivityInput(
                context=ctx,
                project_id=proj.project_id,
                name="Lay Foundations",
            )
        )
        assert act.activity_id is not None

        # Get and list activities
        act_details = get_project_activity(organization_id=org.organization_id, activity_id=act.activity_id)
        assert act_details.name == "Lay Foundations"
        assert act_details.status == ProjectActivityStatus.PENDING.value

        activities = list_project_activities(organization_id=org.organization_id, project_id=proj.project_id)
        assert len(activities) == 1
        assert activities[0].id == act.activity_id

        # Update activity status
        upd = update_project_activity(
            UpdateProjectActivityInput(
                context=ctx,
                activity_id=act.activity_id,
                status=ProjectActivityStatus.IN_PROGRESS.value,
            )
        )
        assert upd.status == ProjectActivityStatus.IN_PROGRESS.value

        # Invalid transition: IN_PROGRESS -> PENDING
        with pytest.raises(InvalidProjectActivityTransitionError):
            update_project_activity(
                UpdateProjectActivityInput(
                    context=ctx,
                    activity_id=act.activity_id,
                    status=ProjectActivityStatus.PENDING.value,
                )
            )

        # Not found query
        with pytest.raises(ProjectActivityNotFoundError):
            get_project_activity(organization_id=org.organization_id, activity_id=uuid.uuid4())


@pytest.fixture
def org_context() -> tuple[uuid.UUID, ExecutionContext]:
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )
    org = create_organization(
        CreateOrgInput(
            context=init_ctx,
            name=f"Update NGO {uuid.uuid4().hex[:6]}",
            slug=f"update-ngo-{uuid.uuid4().hex[:6]}",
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
class TestUpdateProgramCommand:
    """Covers every branch of the update-program command."""

    def test_missing_org_context_rejected(self) -> None:
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(ProgramError, match="Organization context is required"):
            update_program(UpdateProgramInput(context=ctx, program_id=uuid.uuid4(), name="Ghost"))

    def test_program_not_found_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        with pytest.raises(ProgramNotFoundError, match="not found"):
            update_program(UpdateProgramInput(context=ctx, program_id=uuid.uuid4(), name="Ghost"))

    def test_updates_name_description_and_dates(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Base Program"))

        result = update_program(
            UpdateProgramInput(
                context=ctx,
                program_id=prog.program_id,
                name="Renamed Program",
                description="Updated description",
                start_date=date(2026, 1, 1),
                end_date=date(2026, 12, 31),
            )
        )

        stored = Program.objects.get(id=prog.program_id)
        assert stored.name == "Renamed Program"
        assert stored.description == "Updated description"
        assert stored.start_date == date(2026, 1, 1)
        assert stored.end_date == date(2026, 12, 31)
        assert result.program_id == prog.program_id
        assert result.status == stored.status

    def test_description_only_update_skips_status_and_name(
        self, org_context: tuple[uuid.UUID, ExecutionContext]
    ) -> None:
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Base Program"))

        update_program(UpdateProgramInput(context=ctx, program_id=prog.program_id, description="Only notes"))

        stored = Program.objects.get(id=prog.program_id)
        assert stored.name == "Base Program"
        assert stored.description == "Only notes"

    def test_duplicate_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        create_program(CreateProgramInput(context=ctx, name="First Program"))
        second = create_program(CreateProgramInput(context=ctx, name="Second Program"))

        with pytest.raises(ProgramError, match="already exists"):
            update_program(UpdateProgramInput(context=ctx, program_id=second.program_id, name="First Program"))

    def test_invalid_status_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Base Program"))

        with pytest.raises(ProgramError, match="Invalid program status"):
            update_program(UpdateProgramInput(context=ctx, program_id=prog.program_id, status="bogus"))

    def test_invalid_date_range_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Base Program"))

        with pytest.raises(ProgramError, match="end date must be on or after start date"):
            update_program(
                UpdateProgramInput(
                    context=ctx,
                    program_id=prog.program_id,
                    start_date=date(2026, 12, 31),
                    end_date=date(2026, 1, 1),
                )
            )


@pytest.mark.django_db
class TestUpdateProjectCommand:
    """Covers every branch of the update-project command."""

    def test_missing_org_context_rejected(self) -> None:
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(ProgramError, match="Organization context is required"):
            update_project(UpdateProjectInput(context=ctx, project_id=uuid.uuid4(), name="Ghost"))

    def test_project_not_found_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        with pytest.raises(ProjectNotFoundError, match="not found"):
            update_project(UpdateProjectInput(context=ctx, project_id=uuid.uuid4(), name="Ghost"))

    def test_updates_fields_skipping_status(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Host Program"))
        proj = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Base Project"))

        result = update_project(
            UpdateProjectInput(
                context=ctx,
                project_id=proj.project_id,
                name="Renamed Project",
                description="Updated description",
                budget_currency="USD",
            )
        )

        stored = Project.objects.get(id=proj.project_id)
        assert stored.name == "Renamed Project"
        assert stored.description == "Updated description"
        assert stored.budget_currency == "USD"
        assert result.project_id == proj.project_id

    def test_duplicate_name_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Host Program"))
        create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Alpha Project"))
        second = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Beta Project"))

        with pytest.raises(ProgramError, match="already exists in this program"):
            update_project(UpdateProjectInput(context=ctx, project_id=second.project_id, name="Alpha Project"))

    def test_invalid_status_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="Host Program"))
        proj = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Base Project"))

        with pytest.raises(ProgramError, match="Invalid project status"):
            update_project(UpdateProjectInput(context=ctx, project_id=proj.project_id, status="bogus"))


@pytest.mark.django_db
class TestUpdateProjectActivityCommand:
    """Covers every branch of the update-project-activity command."""

    def _activity(self, ctx: ExecutionContext) -> uuid.UUID:
        prog = create_program(CreateProgramInput(context=ctx, name=f"Activity Prog {uuid.uuid4().hex[:6]}"))
        proj = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="Host Project"))
        act = create_project_activity(
            CreateProjectActivityInput(context=ctx, project_id=proj.project_id, name="Base Activity")
        )
        return act.activity_id

    def test_missing_org_context_rejected(self) -> None:
        ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )
        with pytest.raises(ProgramError, match="Organization context is required"):
            update_project_activity(UpdateProjectActivityInput(context=ctx, activity_id=uuid.uuid4(), name="Ghost"))

    def test_activity_not_found_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        with pytest.raises(ProjectActivityNotFoundError, match="not found"):
            update_project_activity(UpdateProjectActivityInput(context=ctx, activity_id=uuid.uuid4(), name="Ghost"))

    def test_updates_name_and_due_date_skipping_status(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        activity_id = self._activity(ctx)

        result = update_project_activity(
            UpdateProjectActivityInput(
                context=ctx,
                activity_id=activity_id,
                name="Renamed Activity",
                due_date=date(2026, 6, 30),
            )
        )

        stored = ProjectActivity.objects.get(id=activity_id)
        assert stored.name == "Renamed Activity"
        assert stored.due_date == date(2026, 6, 30)
        assert result.activity_id == activity_id

    def test_invalid_status_rejected(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        _, ctx = org_context
        activity_id = self._activity(ctx)

        with pytest.raises(ProgramError, match="Invalid activity status"):
            update_project_activity(UpdateProjectActivityInput(context=ctx, activity_id=activity_id, status="bogus"))


@pytest.mark.django_db
class TestListProjectActivitiesQuery:
    """Covers every filter branch of the list-project-activities query."""

    def test_filters_by_program_status_and_search(self, org_context: tuple[uuid.UUID, ExecutionContext]) -> None:
        org_id, ctx = org_context
        prog = create_program(CreateProgramInput(context=ctx, name="List Program"))
        proj = create_project(CreateProjectInput(context=ctx, program_id=prog.program_id, name="List Project"))
        activity = create_project_activity(
            CreateProjectActivityInput(context=ctx, project_id=proj.project_id, name="Alpha Task")
        )
        create_project_activity(CreateProjectActivityInput(context=ctx, project_id=proj.project_id, name="Beta Task"))

        results = list_project_activities(
            organization_id=org_id,
            program_id=prog.program_id,
            status=ProjectActivityStatus.PENDING.value,
            search="Alpha",
        )

        assert len(results) == 1
        assert results[0].id == activity.activity_id
        assert results[0].name == "Alpha Task"
