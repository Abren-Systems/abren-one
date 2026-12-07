from rest_framework import serializers

from abren_one.platform.common.query_params import (
    SearchPaginationQuerySerializer,
    make_paginated_serializer,
)


class AuditEventListQuerySerializer(SearchPaginationQuerySerializer):
    """Query parameters for listing tenant-scoped audit trail events."""

    outcome = serializers.ChoiceField(
        choices=["success", "denied", "failed"],
        required=False,
        allow_null=True,
        default=None,
    )
    action = serializers.CharField(required=False, allow_blank=False, default=None)


class AuditEventResponseSerializer(serializers.Serializer):
    """Serialized immutable audit trail event."""

    id = serializers.UUIDField()
    actor_type = serializers.CharField()
    actor_id = serializers.UUIDField(allow_null=True)
    actor_username = serializers.CharField(allow_null=True)
    actor_role = serializers.CharField(allow_null=True)
    organization_id = serializers.UUIDField(allow_null=True)
    action = serializers.CharField()
    target_type = serializers.CharField()
    target_id = serializers.UUIDField()
    timestamp = serializers.DateTimeField()
    correlation_id = serializers.UUIDField()
    outcome = serializers.CharField()
    metadata = serializers.DictField(child=serializers.JSONField())


PaginatedAuditEventResponseSerializer = make_paginated_serializer(
    AuditEventResponseSerializer,
    name="PaginatedAuditEventResponse",
)
