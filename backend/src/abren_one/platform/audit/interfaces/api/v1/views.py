from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from abren_one.platform.audit.interfaces.api.v1.serializers import (
    AuditEventListQuerySerializer,
    PaginatedAuditEventResponseSerializer,
)
from abren_one.platform.audit.queries import list_audit_events_paginated
from abren_one.platform.authorization.permissions import require_permission
from abren_one.platform.common.query_params import parse_query_params
from abren_one.platform.tenancy.context import get_org_context
from abren_one.platform.tenancy.permissions import HasOrganizationContext


class AuditEventListView(APIView):
    """List immutable audit events for the active organization."""

    permission_classes = [IsAuthenticated, HasOrganizationContext, require_permission("audit:view")]

    @extend_schema(
        tags=["Audit"],
        parameters=[AuditEventListQuerySerializer],
        responses={200: PaginatedAuditEventResponseSerializer},
        description="List immutable audit trail events for the active organization.",
    )
    def get(self, request: Request) -> Response:
        query = parse_query_params(AuditEventListQuerySerializer, request)
        events = list_audit_events_paginated(
            organization_id=get_org_context(request).organization_id,
            outcome=query["outcome"],
            action=query["action"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        return Response(PaginatedAuditEventResponseSerializer(events).data)
