import uuid

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from abren_one.modules.organizations.models import Membership, Organization
from abren_one.platform.audit.service import record_audit_event, record_security_event
from abren_one.platform.identity.models import User


@pytest.mark.django_db
class TestAuditEventsAPI:
    def setup_method(self) -> None:
        self.client = APIClient()
        self.owner = User.objects.create_user(username="audit_owner", password="secretpassword")
        self.admin = User.objects.create_user(username="audit_admin", password="secretpassword")
        self.staff = User.objects.create_user(username="audit_staff", password="secretpassword")

        self.org_a = Organization.objects.create(name="Org Alpha", slug="org-alpha")
        self.org_b = Organization.objects.create(name="Org Beta", slug="org-beta")

        Membership.objects.create(organization=self.org_a, user=self.owner, role="owner", status="active")
        Membership.objects.create(organization=self.org_a, user=self.admin, role="admin", status="active")
        Membership.objects.create(organization=self.org_a, user=self.staff, role="staff", status="active")
        Membership.objects.create(organization=self.org_b, user=self.owner, role="owner", status="active")

        self.event_a1 = record_audit_event(
            actor_type="user",
            actor_id=self.owner.id,
            actor_role="owner",
            organization_id=self.org_a.id,
            action="program.created",
            target_type="programs.Program",
            target_id=uuid.uuid4(),
            correlation_id=uuid.uuid4(),
            outcome="success",
            metadata={"name": "Emergency WASH"},
        )
        self.event_a2 = record_security_event(
            actor_type="user",
            actor_id=self.staff.id,
            actor_role="staff",
            organization_id=self.org_a.id,
            action="finance.account.denied",
            target_type="finance.Account",
            target_id=uuid.uuid4(),
            correlation_id=uuid.uuid4(),
            outcome="denied",
            metadata={"reason": "insufficient_role"},
        )
        self.event_b1 = record_audit_event(
            actor_type="user",
            actor_id=self.owner.id,
            actor_role="owner",
            organization_id=self.org_b.id,
            action="branch.created",
            target_type="organizations.Branch",
            target_id=uuid.uuid4(),
            correlation_id=uuid.uuid4(),
            outcome="success",
        )

    def test_requires_authentication(self) -> None:
        res = self.client.get(
            "/api/v1/audit/events/",
            HTTP_X_ORGANIZATION_ID=str(self.org_a.id),
        )
        assert res.status_code == status.HTTP_403_FORBIDDEN

    def test_denies_staff_role(self) -> None:
        self.client.force_authenticate(user=self.staff)
        res = self.client.get(
            "/api/v1/audit/events/",
            HTTP_X_ORGANIZATION_ID=str(self.org_a.id),
        )
        assert res.status_code == status.HTTP_403_FORBIDDEN

    def test_owner_and_admin_list_tenant_scoped_events(self) -> None:
        for actor in (self.owner, self.admin):
            self.client.force_authenticate(user=actor)
            res = self.client.get(
                "/api/v1/audit/events/",
                HTTP_X_ORGANIZATION_ID=str(self.org_a.id),
            )
            assert res.status_code == status.HTTP_200_OK
            assert isinstance(res.data, dict)
            assert res.data["count"] == 2
            actions = {item["action"] for item in res.data["results"]}
            assert actions == {"program.created", "finance.account.denied"}
            assert "branch.created" not in actions

            usernames = {item["action"]: item["actor_username"] for item in res.data["results"]}
            assert usernames["program.created"] == "audit_owner"
            assert usernames["finance.account.denied"] == "audit_staff"

    def test_filters_by_outcome_action_search_and_pagination(self) -> None:
        self.client.force_authenticate(user=self.owner)

        res_denied = self.client.get(
            "/api/v1/audit/events/?outcome=denied",
            HTTP_X_ORGANIZATION_ID=str(self.org_a.id),
        )
        assert res_denied.status_code == status.HTTP_200_OK
        assert isinstance(res_denied.data, dict)
        assert res_denied.data["count"] == 1
        assert res_denied.data["results"][0]["action"] == "finance.account.denied"

        res_search = self.client.get(
            "/api/v1/audit/events/?search=audit_staff",
            HTTP_X_ORGANIZATION_ID=str(self.org_a.id),
        )
        assert res_search.status_code == status.HTTP_200_OK
        assert isinstance(res_search.data, dict)
        assert res_search.data["count"] == 1
        assert res_search.data["results"][0]["actor_username"] == "audit_staff"

        res_page = self.client.get(
            "/api/v1/audit/events/?limit=1&offset=1",
            HTTP_X_ORGANIZATION_ID=str(self.org_a.id),
        )
        assert res_page.status_code == status.HTTP_200_OK
        assert isinstance(res_page.data, dict)
        assert res_page.data["count"] == 2
        assert res_page.data["limit"] == 1
        assert res_page.data["offset"] == 1
        assert len(res_page.data["results"]) == 1
