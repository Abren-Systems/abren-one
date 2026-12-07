import uuid

from rest_framework import status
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
    execute as list_branches,
)
from abren_one.modules.organizations.application.queries.list_departments import (
    execute as list_departments,
)
from abren_one.modules.organizations.application.queries.list_members import (
    execute as list_members,
)
from abren_one.modules.organizations.application.queries.list_user_organizations import (
    execute as list_user_organizations,
)
from abren_one.modules.organizations.interfaces.api.v1.serializers import (
    AddMemberRequestSerializer,
    BranchResponseSerializer,
    CreateBranchRequestSerializer,
    CreateDepartmentRequestSerializer,
    CreateOrganizationRequestSerializer,
    DepartmentResponseSerializer,
    MemberResponseSerializer,
    OrganizationResponseSerializer,
    UserOrganizationResponseSerializer,
)
from abren_one.platform.authorization.permissions import require_permission
from abren_one.platform.common.context import build_execution_context
from abren_one.platform.identity.models import User
from abren_one.platform.tenancy.context import get_org_context
from abren_one.platform.tenancy.permissions import HasOrganizationContext


class ProvisionOrganizationView(APIView):
    """Initial organization provisioning and user organizations listing (§5.2, §5.3).

    Requires authentication, but does NOT require prior organization context.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        try:
            limit = max(1, min(int(request.query_params.get("limit", 100)), 500))
        except ValueError, TypeError:
            limit = 100
        try:
            offset = max(0, int(request.query_params.get("offset", 0)))
        except ValueError, TypeError:
            offset = 0

        if not isinstance(request.user, User):
            raise PermissionDenied("Authentication is required.")

        orgs = list_user_organizations(
            user_id=request.user.id,
            limit=limit,
            offset=offset,
        )
        return Response(
            UserOrganizationResponseSerializer(orgs, many=True).data,
            status=status.HTTP_200_OK,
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

    def get(self, request: Request) -> Response:
        is_active_param = request.query_params.get("is_active")
        is_active = None
        if is_active_param is not None:
            is_active = is_active_param.lower() in ("true", "1")
        try:
            limit = max(1, min(int(request.query_params.get("limit", 100)), 500))
        except ValueError, TypeError:
            limit = 100
        try:
            offset = max(0, int(request.query_params.get("offset", 0)))
        except ValueError, TypeError:
            offset = 0

        branches = list_branches(
            organization_id=get_org_context(request).organization_id,
            is_active=is_active,
            limit=limit,
            offset=offset,
        )
        return Response(BranchResponseSerializer(branches, many=True).data)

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

    def get(self, request: Request) -> Response:
        branch_id_raw = request.query_params.get("branch_id")
        branch_id = uuid.UUID(branch_id_raw) if branch_id_raw else None
        try:
            limit = max(1, min(int(request.query_params.get("limit", 100)), 500))
        except ValueError, TypeError:
            limit = 100
        try:
            offset = max(0, int(request.query_params.get("offset", 0)))
        except ValueError, TypeError:
            offset = 0

        departments = list_departments(
            organization_id=get_org_context(request).organization_id,
            branch_id=branch_id,
            limit=limit,
            offset=offset,
        )
        return Response(DepartmentResponseSerializer(departments, many=True).data)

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

    def get(self, request: Request) -> Response:
        role = request.query_params.get("role")
        status_param = request.query_params.get("status")
        try:
            limit = max(1, min(int(request.query_params.get("limit", 100)), 500))
        except ValueError, TypeError:
            limit = 100
        try:
            offset = max(0, int(request.query_params.get("offset", 0)))
        except ValueError, TypeError:
            offset = 0

        members = list_members(
            organization_id=get_org_context(request).organization_id,
            role=role,
            status=status_param,
            limit=limit,
            offset=offset,
        )
        return Response(MemberResponseSerializer(members, many=True).data)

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

    def post(self, request: Request, membership_id: uuid.UUID) -> Response:
        context = build_execution_context(request)
        result = activate_membership(ActivateMembershipInput(context=context, membership_id=membership_id))
        return Response({"membership_id": str(result.membership_id), "status": result.status})


class SuspendMemberView(APIView):
    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("members:manage")]

    def post(self, request: Request, membership_id: uuid.UUID) -> Response:
        context = build_execution_context(request)
        result = suspend_membership(SuspendMembershipInput(context=context, membership_id=membership_id))
        return Response({"membership_id": str(result.membership_id), "status": result.status})


class RevokeMemberView(APIView):
    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("members:manage")]

    def post(self, request: Request, membership_id: uuid.UUID) -> Response:
        context = build_execution_context(request)
        result = revoke_membership(RevokeMembershipInput(context=context, membership_id=membership_id))
        return Response({"membership_id": str(result.membership_id), "status": "revoked"})
