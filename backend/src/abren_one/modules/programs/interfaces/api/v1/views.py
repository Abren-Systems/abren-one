import uuid

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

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
    execute_paginated as list_programs,
)
from abren_one.modules.programs.application.queries.list_project_activities import (
    execute_paginated as list_project_activities,
)
from abren_one.modules.programs.application.queries.list_projects import (
    execute_paginated as list_projects,
)
from abren_one.modules.programs.interfaces.api.v1.serializers import (
    CreateProgramRequestSerializer,
    CreateProjectActivityRequestSerializer,
    CreateProjectRequestSerializer,
    PaginatedProgramSummaryResponseSerializer,
    PaginatedProjectActivitySummaryResponseSerializer,
    PaginatedProjectSummaryResponseSerializer,
    ProgramDetailResponseSerializer,
    ProgramListQuerySerializer,
    ProjectActivityDetailResponseSerializer,
    ProjectActivityListQuerySerializer,
    ProjectDetailResponseSerializer,
    ProjectListQuerySerializer,
    UpdateProgramRequestSerializer,
    UpdateProjectActivityRequestSerializer,
    UpdateProjectRequestSerializer,
)
from abren_one.platform.authorization.permissions import require_permission
from abren_one.platform.common.context import build_execution_context
from abren_one.platform.common.query_params import parse_query_params
from abren_one.platform.tenancy.context import get_org_context
from abren_one.platform.tenancy.permissions import HasOrganizationContext


class ProgramListCreateView(APIView):
    """List and create programs for the active organization (§7.2)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("programs:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("programs:view")(),
        ]

    @extend_schema(
        tags=["Programs"],
        parameters=[ProgramListQuerySerializer],
        responses={200: PaginatedProgramSummaryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(ProgramListQuerySerializer, request)
        programs = list_programs(
            organization_id=get_org_context(request).organization_id,
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedProgramSummaryResponseSerializer(programs).data)

    @extend_schema(
        tags=["Programs"],
        request=CreateProgramRequestSerializer,
        responses={201: inline_serializer("CreateProgramResponse", fields={"program_id": serializers.UUIDField()})},
    )
    def post(self, request: Request) -> Response:
        serializer = CreateProgramRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_program(
            CreateProgramInput(
                context=context,
                name=serializer.validated_data["name"],
                description=serializer.validated_data.get("description", ""),
                start_date=serializer.validated_data.get("start_date"),
                end_date=serializer.validated_data.get("end_date"),
            )
        )

        return Response({"program_id": str(result.program_id)}, status=status.HTTP_201_CREATED)


class ProgramDetailView(APIView):
    """Retrieve or update details for a specific program (§7.2)."""

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("programs:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("programs:view")(),
        ]

    @extend_schema(
        tags=["Programs"],
        responses={200: ProgramDetailResponseSerializer},
    )
    def get(self, request: Request, program_id: uuid.UUID) -> Response:
        result = get_program(
            organization_id=get_org_context(request).organization_id,
            program_id=program_id,
        )
        return Response(ProgramDetailResponseSerializer(result).data)

    @extend_schema(
        tags=["Programs"],
        request=UpdateProgramRequestSerializer,
        responses={
            200: inline_serializer(
                "UpdateProgramResponse",
                fields={"program_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def patch(self, request: Request, program_id: uuid.UUID) -> Response:
        serializer = UpdateProgramRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = update_program(
            UpdateProgramInput(
                context=context,
                program_id=program_id,
                name=serializer.validated_data.get("name"),
                description=serializer.validated_data.get("description"),
                status=serializer.validated_data.get("status"),
                start_date=serializer.validated_data.get("start_date"),
                end_date=serializer.validated_data.get("end_date"),
            )
        )
        return Response({"program_id": str(result.program_id), "status": result.status})


class ProjectListCreateView(APIView):
    """List and create projects for the active organization."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("projects:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("programs:view")(),
        ]

    @extend_schema(
        tags=["Programs"],
        parameters=[ProjectListQuerySerializer],
        responses={200: PaginatedProjectSummaryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(ProjectListQuerySerializer, request)
        projects = list_projects(
            organization_id=get_org_context(request).organization_id,
            program_id=query["program_id"],
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedProjectSummaryResponseSerializer(projects).data)

    @extend_schema(
        tags=["Programs"],
        request=CreateProjectRequestSerializer,
        responses={201: inline_serializer("CreateProjectResponse", fields={"project_id": serializers.UUIDField()})},
    )
    def post(self, request: Request) -> Response:
        serializer = CreateProjectRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_project(
            CreateProjectInput(
                context=context,
                program_id=serializer.validated_data["program_id"],
                name=serializer.validated_data["name"],
                description=serializer.validated_data.get("description", ""),
                budget_currency=serializer.validated_data.get("budget_currency") or "",
            )
        )
        return Response({"project_id": str(result.project_id)}, status=status.HTTP_201_CREATED)


class ProjectDetailView(APIView):
    """Retrieve or update details for a specific project."""

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("projects:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("programs:view")(),
        ]

    @extend_schema(
        tags=["Programs"],
        responses={200: ProjectDetailResponseSerializer},
    )
    def get(self, request: Request, project_id: uuid.UUID) -> Response:
        project = get_project(
            organization_id=get_org_context(request).organization_id,
            project_id=project_id,
        )
        return Response(ProjectDetailResponseSerializer(project).data)

    @extend_schema(
        tags=["Programs"],
        request=UpdateProjectRequestSerializer,
        responses={
            200: inline_serializer(
                "UpdateProjectResponse",
                fields={"project_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def patch(self, request: Request, project_id: uuid.UUID) -> Response:
        serializer = UpdateProjectRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = update_project(
            UpdateProjectInput(
                context=context,
                project_id=project_id,
                name=serializer.validated_data.get("name"),
                description=serializer.validated_data.get("description"),
                status=serializer.validated_data.get("status"),
                budget_currency=serializer.validated_data.get("budget_currency"),
            )
        )
        return Response({"project_id": str(result.project_id), "status": result.status})


class ProjectActivityListCreateView(APIView):
    """List and create activities for the active organization."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("activities:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("programs:view")(),
        ]

    @extend_schema(
        tags=["Programs"],
        parameters=[ProjectActivityListQuerySerializer],
        responses={200: PaginatedProjectActivitySummaryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(ProjectActivityListQuerySerializer, request)
        activities = list_project_activities(
            organization_id=get_org_context(request).organization_id,
            program_id=query["program_id"],
            project_id=query["project_id"],
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedProjectActivitySummaryResponseSerializer(activities).data)

    @extend_schema(
        tags=["Programs"],
        request=CreateProjectActivityRequestSerializer,
        responses={
            201: inline_serializer("CreateProjectActivityResponse", fields={"activity_id": serializers.UUIDField()})
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateProjectActivityRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_project_activity(
            CreateProjectActivityInput(
                context=context,
                project_id=serializer.validated_data["project_id"],
                name=serializer.validated_data["name"],
                due_date=serializer.validated_data.get("due_date"),
            )
        )
        return Response({"activity_id": str(result.activity_id)}, status=status.HTTP_201_CREATED)


class ProjectActivityDetailView(APIView):
    """Retrieve or update details for a specific activity."""

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("activities:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("programs:view")(),
        ]

    @extend_schema(
        tags=["Programs"],
        responses={200: ProjectActivityDetailResponseSerializer},
    )
    def get(self, request: Request, activity_id: uuid.UUID) -> Response:
        activity = get_project_activity(
            organization_id=get_org_context(request).organization_id,
            activity_id=activity_id,
        )
        return Response(ProjectActivityDetailResponseSerializer(activity).data)

    @extend_schema(
        tags=["Programs"],
        request=UpdateProjectActivityRequestSerializer,
        responses={
            200: inline_serializer(
                "UpdateProjectActivityResponse",
                fields={"activity_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def patch(self, request: Request, activity_id: uuid.UUID) -> Response:
        serializer = UpdateProjectActivityRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = update_project_activity(
            UpdateProjectActivityInput(
                context=context,
                activity_id=activity_id,
                name=serializer.validated_data.get("name"),
                status=serializer.validated_data.get("status"),
                due_date=serializer.validated_data.get("due_date"),
            )
        )
        return Response({"activity_id": str(result.activity_id), "status": result.status})
