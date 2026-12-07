import uuid

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from abren_one.modules.organizations.application.commands.activate_membership import (
    ActivateMembershipInput,
)
from abren_one.modules.organizations.application.commands.activate_membership import (
    execute as activate_membership,
)
from abren_one.modules.organizations.application.commands.add_member import (
    AddMemberInput,
)
from abren_one.modules.organizations.application.commands.add_member import (
    execute as add_member,
)
from abren_one.modules.organizations.application.commands.create_branch import (
    CreateBranchInput,
)
from abren_one.modules.organizations.application.commands.create_branch import (
    execute as create_branch,
)
from abren_one.modules.organizations.application.commands.create_department import (
    CreateDepartmentInput,
)
from abren_one.modules.organizations.application.commands.create_department import (
    execute as create_department,
)
from abren_one.modules.organizations.application.commands.create_organization import (
    CreateOrganizationInput,
)
from abren_one.modules.organizations.application.commands.create_organization import (
    execute as create_organization,
)
from abren_one.modules.organizations.application.commands.revoke_membership import (
    RevokeMembershipInput,
)
from abren_one.modules.organizations.application.commands.revoke_membership import (
    execute as revoke_membership,
)
from abren_one.modules.organizations.application.commands.suspend_membership import (
    SuspendMembershipInput,
)
from abren_one.modules.organizations.application.commands.suspend_membership import (
    execute as suspend_membership,
)
from abren_one.modules.organizations.application.queries.get_department import (
    execute as get_department,
)
from abren_one.modules.organizations.application.queries.get_organization import (
    execute as get_organization,
)
from abren_one.modules.organizations.application.queries.list_branches import (
    execute_paginated as list_branches,
)
from abren_one.modules.organizations.application.queries.list_departments import (
    execute_paginated as list_departments,
)
from abren_one.modules.organizations.application.queries.list_members import (
    execute_paginated as list_members,
)
from abren_one.modules.organizations.application.queries.list_user_organizations import (
    execute_paginated as list_user_organizations,
)
from abren_one.modules.organizations.interfaces.api.v1.serializers import (
    AddMemberRequestSerializer,
    BranchListQuerySerializer,
    CreateBranchRequestSerializer,
    CreateDepartmentRequestSerializer,
    CreateOrganizationRequestSerializer,
    DepartmentListQuerySerializer,
    DepartmentResponseSerializer,
    MemberListQuerySerializer,
    OrganizationListQuerySerializer,
    OrganizationResponseSerializer,
    PaginatedBranchResponseSerializer,
    PaginatedDepartmentResponseSerializer,
    PaginatedMemberResponseSerializer,
    PaginatedUserOrganizationResponseSerializer,
)
from abren_one.platform.authorization.permissions import require_permission
from abren_one.platform.common.context import build_execution_context
from abren_one.platform.common.query_params import parse_query_params
from abren_one.platform.identity.models import User
from abren_one.platform.tenancy.context import get_org_context
from abren_one.platform.tenancy.permissions import HasOrganizationContext


class ProvisionOrganizationView(APIView):
    """Initial organization provisioning and user organizations listing (§5.2, §5.3).

    Requires authentication, but does NOT require prior organization context.
    """

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Organizations"],
        parameters=[OrganizationListQuerySerializer],
        responses={200: PaginatedUserOrganizationResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(OrganizationListQuerySerializer, request)
        if not isinstance(request.user, User):
            raise PermissionDenied("Authentication is required.")

        orgs = list_user_organizations(
            user_id=request.user.id,
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(
            PaginatedUserOrganizationResponseSerializer(orgs).data,
            status=status.HTTP_200_OK,
        )

    @extend_schema(
        tags=["Organizations"],
        request=CreateOrganizationRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateOrganizationResponse",
                fields={"organization_id": serializers.UUIDField(), "slug": serializers.CharField()},
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateOrganizationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_organization(
            CreateOrganizationInput(
                context=context,
                name=serializer.validated_data["name"],
                slug=serializer.validated_data["slug"],
            )
        )

        return Response(
            {"organization_id": str(result.organization_id), "slug": result.slug},
            status=status.HTTP_201_CREATED,
        )


class CurrentOrganizationDetailView(APIView):
    """Retrieve details for the active organization context (§5.3)."""

    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("organizations:view")]

    @extend_schema(
        tags=["Organizations"],
        responses={200: OrganizationResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        result = get_organization(organization_id=get_org_context(request).organization_id)
        return Response(OrganizationResponseSerializer(result).data)


class BranchListCreateView(APIView):
    """List or create branches in the active organization."""

    def get_permissions(self):
        perms = [IsAuthenticated(), HasOrganizationContext()]
        if self.request and self.request.method == "POST":
            perms.append(require_permission("organizations:manage")())
        else:
            perms.append(require_permission("organizations:view")())
        return perms

    @extend_schema(
        tags=["Organizations"],
        parameters=[BranchListQuerySerializer],
        responses={200: PaginatedBranchResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(BranchListQuerySerializer, request)
        branches = list_branches(
            organization_id=get_org_context(request).organization_id,
            is_active=query["is_active"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedBranchResponseSerializer(branches).data)

    @extend_schema(
        tags=["Organizations"],
        request=CreateBranchRequestSerializer,
        responses={201: inline_serializer("CreateBranchResponse", fields={"branch_id": serializers.UUIDField()})},
    )
    def post(self, request: Request) -> Response:
        serializer = CreateBranchRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_branch(
            CreateBranchInput(
                context=context,
                name=serializer.validated_data["name"],
                code=serializer.validated_data["code"],
                is_headquarters=serializer.validated_data.get("is_headquarters", False),
            )
        )

        return Response({"branch_id": str(result.branch_id)}, status=status.HTTP_201_CREATED)


class DepartmentListCreateView(APIView):
    """List or create departments in the active organization."""

    def get_permissions(self):
        perms = [IsAuthenticated(), HasOrganizationContext()]
        if self.request and self.request.method == "POST":
            perms.append(require_permission("organizations:manage")())
        else:
            perms.append(require_permission("organizations:view")())
        return perms

    @extend_schema(
        tags=["Organizations"],
        parameters=[DepartmentListQuerySerializer],
        responses={200: PaginatedDepartmentResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(DepartmentListQuerySerializer, request)
        departments = list_departments(
            organization_id=get_org_context(request).organization_id,
            branch_id=query["branch_id"],
            is_active=query["is_active"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedDepartmentResponseSerializer(departments).data)

    @extend_schema(
        tags=["Organizations"],
        request=CreateDepartmentRequestSerializer,
        responses={
            201: inline_serializer("CreateDepartmentResponse", fields={"department_id": serializers.UUIDField()})
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateDepartmentRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_department(
            CreateDepartmentInput(
                context=context,
                name=serializer.validated_data["name"],
                code=serializer.validated_data["code"],
                branch_id=serializer.validated_data.get("branch_id"),
            )
        )

        return Response({"department_id": str(result.department_id)}, status=status.HTTP_201_CREATED)


class DepartmentDetailView(APIView):
    """Retrieve a department by ID within the active organization."""

    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("organizations:view")]

    @extend_schema(
        tags=["Organizations"],
        responses={200: DepartmentResponseSerializer},
    )
    def get(self, request: Request, department_id: uuid.UUID) -> Response:
        dept = get_department(
            organization_id=get_org_context(request).organization_id,
            department_id=department_id,
        )
        return Response(DepartmentResponseSerializer(dept).data)


class MemberListCreateView(APIView):
    """List or add members in the active organization."""

    def get_permissions(self):
        perms = [IsAuthenticated(), HasOrganizationContext()]
        if self.request and self.request.method == "POST":
            perms.append(require_permission("members:manage")())
        else:
            perms.append(require_permission("members:view")())
        return perms

    @extend_schema(
        tags=["Organizations"],
        parameters=[MemberListQuerySerializer],
        responses={200: PaginatedMemberResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(MemberListQuerySerializer, request)
        members = list_members(
            organization_id=get_org_context(request).organization_id,
            role=query["role"],
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedMemberResponseSerializer(members).data)

    @extend_schema(
        tags=["Organizations"],
        request=AddMemberRequestSerializer,
        responses={201: inline_serializer("AddMemberResponse", fields={"membership_id": serializers.UUIDField()})},
    )
    def post(self, request: Request) -> Response:
        serializer = AddMemberRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = add_member(
            AddMemberInput(
                context=context,
                user_id=serializer.validated_data["user_id"],
                role=serializer.validated_data["role"],
            )
        )

        return Response({"membership_id": str(result.membership_id)}, status=status.HTTP_201_CREATED)


class ActivateMemberView(APIView):
    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("members:manage")]

    @extend_schema(
        tags=["Organizations"],
        request=None,
        responses={
            200: inline_serializer(
                "ActivateMemberResponse",
                fields={"membership_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def post(self, request: Request, membership_id: uuid.UUID) -> Response:
        context = build_execution_context(request)
        result = activate_membership(ActivateMembershipInput(context=context, membership_id=membership_id))
        return Response({"membership_id": str(result.membership_id), "status": result.status})


class SuspendMemberView(APIView):
    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("members:manage")]

    @extend_schema(
        tags=["Organizations"],
        request=None,
        responses={
            200: inline_serializer(
                "SuspendMemberResponse",
                fields={"membership_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def post(self, request: Request, membership_id: uuid.UUID) -> Response:
        context = build_execution_context(request)
        result = suspend_membership(SuspendMembershipInput(context=context, membership_id=membership_id))
        return Response({"membership_id": str(result.membership_id), "status": result.status})


class RevokeMemberView(APIView):
    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("members:manage")]

    @extend_schema(
        tags=["Organizations"],
        request=None,
        responses={
            200: inline_serializer(
                "RevokeMemberResponse",
                fields={"membership_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def post(self, request: Request, membership_id: uuid.UUID) -> Response:
        context = build_execution_context(request)
        result = revoke_membership(RevokeMembershipInput(context=context, membership_id=membership_id))
        return Response({"membership_id": str(result.membership_id), "status": "revoked"})
