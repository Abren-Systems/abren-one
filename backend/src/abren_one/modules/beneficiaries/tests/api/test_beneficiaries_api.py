import uuid

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from abren_one.modules.beneficiaries.models import Beneficiary, ServiceDelivery
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.platform.common.context import ActorType, ExecutionContext
from abren_one.platform.identity.models import User


@pytest.mark.django_db
class TestBeneficiariesAPI:
    def setup_method(self) -> None:
        self.client = APIClient()
        self.user = User.objects.create_user(username="ben_officer", password="secretpassword")
        self.client.force_authenticate(user=self.user)

        init_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=self.user.id,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        self.org_result = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name="Refugee Relief",
                slug=f"refugee-relief-{uuid.uuid4().hex[:6]}",
            )
        )
        self.org_id = self.org_result.organization_id

    def test_register_and_list_beneficiaries(self) -> None:
        resp = self.client.post(
            "/api/v1/beneficiaries/",
            {
                "beneficiary_type": "individual",
                "identification_number": "REF-001",
                "first_name": "Tariq",
                "last_name": "Al-Mansour",
                "gender": "male",
                "vulnerability_level": "high",
                "contact_phone": "+251922334455",
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert isinstance(resp.data, dict)
        ben_id = resp.data["beneficiary_id"]

        # Detail
        detail_resp = self.client.get(
            f"/api/v1/beneficiaries/{ben_id}/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert detail_resp.status_code == status.HTTP_200_OK
        assert isinstance(detail_resp.data, dict)
        assert detail_resp.data["display_name"] == "Tariq Al-Mansour"
        assert detail_resp.data["vulnerability_level"] == "high"

        # List
        list_resp = self.client.get(
            "/api/v1/beneficiaries/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert list_resp.status_code == status.HTTP_200_OK
        assert isinstance(list_resp.data, dict)
        assert list_resp.data["count"] == 1
        assert list_resp.data["limit"] == 100
        assert list_resp.data["offset"] == 0
        assert len(list_resp.data["results"]) == 1
        assert list_resp.data["results"][0]["id"] == ben_id

        # Patch
        patch_resp = self.client.patch(
            f"/api/v1/beneficiaries/{ben_id}/",
            {"vulnerability_level": "critical"},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert patch_resp.status_code == status.HTTP_200_OK

        detail_resp2 = self.client.get(
            f"/api/v1/beneficiaries/{ben_id}/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert isinstance(detail_resp2.data, dict)
        assert detail_resp2.data["vulnerability_level"] == "critical"

    def test_record_and_list_service_deliveries(self) -> None:
        ben = Beneficiary.objects.create(
            organization_id=self.org_id,
            first_name="Sara",
            last_name="Ibrahim",
            status="active",
        )

        resp = self.client.post(
            "/api/v1/beneficiaries/deliveries/",
            {
                "beneficiary_id": str(ben.id),
                "service_type": "medical_support",
                "delivery_date": "2026-04-15",
                "quantity": "2.00",
                "unit": "consultations",
                "notes": "Post-natal checkup",
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert isinstance(resp.data, dict)
        deliv_id = resp.data["delivery_id"]

        # Detail
        detail_resp = self.client.get(
            f"/api/v1/beneficiaries/deliveries/{deliv_id}/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert detail_resp.status_code == status.HTTP_200_OK
        assert isinstance(detail_resp.data, dict)
        assert detail_resp.data["service_type"] == "medical_support"
        assert detail_resp.data["beneficiary_name"] == "Sara Ibrahim"

        # List
        list_resp = self.client.get(
            "/api/v1/beneficiaries/deliveries/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert list_resp.status_code == status.HTTP_200_OK
        assert isinstance(list_resp.data, dict)
        assert list_resp.data["count"] == 1
        assert len(list_resp.data["results"]) == 1
        assert list_resp.data["results"][0]["id"] == deliv_id

    def test_cross_tenant_beneficiary_isolation(self) -> None:
        """Negative cross-tenant test (§5.6):

        User scoped to Org A cannot see beneficiaries or deliveries belonging to Org B.
        """
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        other_org = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name="Other Org",
                slug=f"other-org-{uuid.uuid4().hex[:6]}",
            )
        )
        other_ben = Beneficiary.objects.create(
            organization_id=other_org.organization_id,
            first_name="Secret",
            last_name="Beneficiary",
        )
        other_deliv = ServiceDelivery.objects.create(
            organization_id=other_org.organization_id,
            beneficiary=other_ben,
            service_type="food_assistance",
            delivery_date="2026-05-01",
            quantity="10.00",
        )

        # 1. Listing beneficiaries as Org A does not include Org B's beneficiary
        list_resp = self.client.get(
            "/api/v1/beneficiaries/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert list_resp.status_code == status.HTTP_200_OK
        assert isinstance(list_resp.data, dict)
        assert list_resp.data["count"] == 0
        assert len(list_resp.data["results"]) == 0

        # 2. Detail access to Org B beneficiary as Org A returns 404
        detail_resp = self.client.get(
            f"/api/v1/beneficiaries/{other_ben.id}/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert detail_resp.status_code == status.HTTP_404_NOT_FOUND

        # 3. Listing deliveries as Org A does not include Org B's delivery
        deliv_list = self.client.get(
            "/api/v1/beneficiaries/deliveries/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert deliv_list.status_code == status.HTTP_200_OK
        assert isinstance(deliv_list.data, dict)
        assert deliv_list.data["count"] == 0
        assert len(deliv_list.data["results"]) == 0

        # 4. Detail access to Org B delivery as Org A returns 404
        deliv_detail = self.client.get(
            f"/api/v1/beneficiaries/deliveries/{other_deliv.id}/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert deliv_detail.status_code == status.HTTP_404_NOT_FOUND

    def test_rbac_permission_denial_for_member_role(self) -> None:
        from rest_framework.test import APIClient

        from abren_one.modules.organizations.public import AddMemberInput, add_member

        member_user = User.objects.create_user(username="ben_member", password="password123")
        admin_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=self.user.id,
            organization_id=self.org_id,
            correlation_id=uuid.uuid4(),
            actor_role="owner",
        )
        add_member(
            AddMemberInput(
                context=admin_ctx,
                user_id=member_user.id,
                role="member",
            )
        )

        member_client = APIClient()
        member_client.force_authenticate(user=member_user)

        # Member can view beneficiaries
        resp_view = member_client.get(
            "/api/v1/beneficiaries/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp_view.status_code == status.HTTP_200_OK

        # Member cannot register beneficiary (403 Forbidden)
        resp_create = member_client.post(
            "/api/v1/beneficiaries/",
            {
                "beneficiary_type": "individual",
                "first_name": "Unauthorized",
                "last_name": "Beneficiary",
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp_create.status_code == status.HTTP_403_FORBIDDEN
        assert isinstance(resp_create.data, dict)
        assert resp_create.data["code"] == "permission_denied"
        assert isinstance(resp_create.data["message"], str)
        assert resp_create.data["details"] == []

    def test_invalid_query_params_return_standard_validation_envelope(self) -> None:
        resp = self.client.get(
            "/api/v1/beneficiaries/deliveries/?beneficiary_id=not-a-uuid&limit=0",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST
        assert isinstance(resp.data, dict)
        assert resp.data["code"] == "validation_error"
        assert resp.data["message"] == "Validation failed."
        details = resp.data["details"]
        assert isinstance(details, list)
        assert {item["field"] for item in details} == {"beneficiary_id", "limit"}

    def test_beneficiary_search_and_vulnerability_filtering(self) -> None:
        Beneficiary.objects.create(
            organization_id=self.org_id,
            first_name="Amina",
            last_name="Hassan",
            identification_number="BEN-101",
            vulnerability_level="critical",
        )
        Beneficiary.objects.create(
            organization_id=self.org_id,
            first_name="Dawit",
            last_name="Bekele",
            identification_number="BEN-202",
            vulnerability_level="low",
        )

        resp = self.client.get(
            "/api/v1/beneficiaries/?search=Amina&vulnerability_level=critical",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp.status_code == status.HTTP_200_OK
        assert isinstance(resp.data, dict)
        assert resp.data["count"] == 1
        assert resp.data["results"][0]["identification_number"] == "BEN-101"
