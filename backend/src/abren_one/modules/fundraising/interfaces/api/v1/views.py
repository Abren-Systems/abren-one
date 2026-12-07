import uuid

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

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
from abren_one.modules.fundraising.application.queries.get_donor import (
    execute as get_donor,
)
from abren_one.modules.fundraising.application.queries.get_grant import (
    execute as get_grant,
)
from abren_one.modules.fundraising.application.queries.list_donations import (
    execute_paginated as list_donations,
)
from abren_one.modules.fundraising.application.queries.list_donors import (
    execute_paginated as list_donors,
)
from abren_one.modules.fundraising.application.queries.list_grants import (
    execute_paginated as list_grants,
)
from abren_one.modules.fundraising.interfaces.api.v1.serializers import (
    CloseGrantRequestSerializer,
    CreateDonorRequestSerializer,
    CreateGrantRequestSerializer,
    DonationListQuerySerializer,
    DonorListQuerySerializer,
    DonorResponseSerializer,
    GrantListQuerySerializer,
    GrantResponseSerializer,
    GrantTransitionRequestSerializer,
    PaginatedDonationResponseSerializer,
    PaginatedDonorResponseSerializer,
    PaginatedGrantResponseSerializer,
    RecordDonationRequestSerializer,
)
from abren_one.platform.authorization.permissions import require_permission
from abren_one.platform.common.context import build_execution_context
from abren_one.platform.common.query_params import parse_query_params
from abren_one.platform.tenancy.context import get_org_context
from abren_one.platform.tenancy.permissions import HasOrganizationContext


class DonorListCreateView(APIView):
    """List and create donors for the active organization (§7.2)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("donors:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("donors:view")(),
        ]

    @extend_schema(
        tags=["Fundraising"],
        parameters=[DonorListQuerySerializer],
        responses={200: PaginatedDonorResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(DonorListQuerySerializer, request)
        donors = list_donors(
            organization_id=get_org_context(request).organization_id,
            donor_type=query["donor_type"],
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedDonorResponseSerializer(donors).data)

    @extend_schema(
        tags=["Fundraising"],
        request=CreateDonorRequestSerializer,
        responses={201: inline_serializer("CreateDonorResponse", fields={"donor_id": serializers.UUIDField()})},
    )
    def post(self, request: Request) -> Response:
        serializer = CreateDonorRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_donor(
            CreateDonorInput(
                context=context,
                name=serializer.validated_data["name"],
                donor_type=serializer.validated_data.get("donor_type", "individual"),
                email=serializer.validated_data.get("email", ""),
                phone=serializer.validated_data.get("phone", ""),
            )
        )

        return Response({"donor_id": str(result.donor_id)}, status=status.HTTP_201_CREATED)


class DonorDetailView(APIView):
    """Retrieve donor details within the active organization (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("donors:view"),
    ]

    @extend_schema(
        tags=["Fundraising"],
        responses={200: DonorResponseSerializer},
    )
    def get(self, request: Request, donor_id: uuid.UUID) -> Response:
        donor = get_donor(donor_id=donor_id, organization_id=get_org_context(request).organization_id)
        return Response(DonorResponseSerializer(donor).data)


class GrantListCreateView(APIView):
    """List and create grants for the active organization (§7.2)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("grants:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("grants:view")(),
        ]

    @extend_schema(
        tags=["Fundraising"],
        parameters=[GrantListQuerySerializer],
        responses={200: PaginatedGrantResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(GrantListQuerySerializer, request)
        grants = list_grants(
            organization_id=get_org_context(request).organization_id,
            donor_id=query["donor_id"],
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedGrantResponseSerializer(grants).data)

    @extend_schema(
        tags=["Fundraising"],
        request=CreateGrantRequestSerializer,
        responses={201: inline_serializer("CreateGrantResponse", fields={"grant_id": serializers.UUIDField()})},
    )
    def post(self, request: Request) -> Response:
        serializer = CreateGrantRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = create_grant(
            CreateGrantInput(
                context=context,
                donor_id=serializer.validated_data["donor_id"],
                title=serializer.validated_data["title"],
                reference_code=serializer.validated_data["reference_code"],
                total_amount=serializer.validated_data["total_amount"],
                currency=serializer.validated_data.get("currency", "USD"),
                start_date=serializer.validated_data["start_date"],
                end_date=serializer.validated_data["end_date"],
                program_id=serializer.validated_data.get("program_id"),
            )
        )

        return Response({"grant_id": str(result.grant_id)}, status=status.HTTP_201_CREATED)


class GrantDetailView(APIView):
    """Retrieve grant details within the active organization (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("grants:view"),
    ]

    @extend_schema(
        tags=["Fundraising"],
        responses={200: GrantResponseSerializer},
    )
    def get(self, request: Request, grant_id: uuid.UUID) -> Response:
        grant = get_grant(grant_id=grant_id, organization_id=get_org_context(request).organization_id)
        return Response(GrantResponseSerializer(grant).data)


class AwardGrantView(APIView):
    """Transition a proposed grant to awarded status (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("grants:manage"),
    ]

    @extend_schema(
        tags=["Fundraising"],
        request=GrantTransitionRequestSerializer,
        responses={
            200: inline_serializer(
                "AwardGrantResponse",
                fields={"grant_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def post(self, request: Request, grant_id: uuid.UUID) -> Response:
        serializer = GrantTransitionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        context = build_execution_context(request)
        result = award_grant(
            AwardGrantInput(context=context, grant_id=grant_id, notes=serializer.validated_data["notes"])
        )
        return Response({"grant_id": str(result.grant_id), "status": result.status}, status=status.HTTP_200_OK)


class ActivateGrantView(APIView):
    """Transition an awarded grant to active status (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("grants:manage"),
    ]

    @extend_schema(
        tags=["Fundraising"],
        request=GrantTransitionRequestSerializer,
        responses={
            200: inline_serializer(
                "ActivateGrantResponse",
                fields={"grant_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def post(self, request: Request, grant_id: uuid.UUID) -> Response:
        serializer = GrantTransitionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        context = build_execution_context(request)
        result = activate_grant(
            ActivateGrantInput(context=context, grant_id=grant_id, notes=serializer.validated_data["notes"])
        )
        return Response({"grant_id": str(result.grant_id), "status": result.status}, status=status.HTTP_200_OK)


class CloseGrantView(APIView):
    """Transition a grant to closed status (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("grants:manage"),
    ]

    @extend_schema(
        tags=["Fundraising"],
        request=CloseGrantRequestSerializer,
        responses={
            200: inline_serializer(
                "CloseGrantResponse",
                fields={"grant_id": serializers.UUIDField(), "status": serializers.CharField()},
            )
        },
    )
    def post(self, request: Request, grant_id: uuid.UUID) -> Response:
        serializer = CloseGrantRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        context = build_execution_context(request)
        result = close_grant(
            CloseGrantInput(context=context, grant_id=grant_id, reason=serializer.validated_data["reason"])
        )
        return Response({"grant_id": str(result.grant_id), "status": result.status}, status=status.HTTP_200_OK)


class DonationListCreateView(APIView):
    """List and record donations for the active organization (§7.2)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("donations:record")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("donations:view")(),
        ]

    @extend_schema(
        tags=["Fundraising"],
        parameters=[DonationListQuerySerializer],
        responses={200: PaginatedDonationResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(DonationListQuerySerializer, request)
        donations = list_donations(
            organization_id=get_org_context(request).organization_id,
            donor_id=query["donor_id"],
            grant_id=query["grant_id"],
            payment_method=query["payment_method"],
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedDonationResponseSerializer(donations).data)

    @extend_schema(
        tags=["Fundraising"],
        request=RecordDonationRequestSerializer,
        responses={201: inline_serializer("RecordDonationResponse", fields={"donation_id": serializers.UUIDField()})},
    )
    def post(self, request: Request) -> Response:
        serializer = RecordDonationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        context = build_execution_context(request)
        result = record_donation(
            RecordDonationInput(
                context=context,
                donor_id=serializer.validated_data["donor_id"],
                amount=serializer.validated_data["amount"],
                currency=serializer.validated_data.get("currency", "USD"),
                payment_method=serializer.validated_data.get("payment_method", "bank_transfer"),
                reference=serializer.validated_data.get("reference", ""),
                grant_id=serializer.validated_data.get("grant_id"),
                program_id=serializer.validated_data.get("program_id"),
                received_at=serializer.validated_data.get("received_at"),
            )
        )

        return Response({"donation_id": str(result.donation_id)}, status=status.HTTP_201_CREATED)
