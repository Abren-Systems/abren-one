import uuid
from decimal import Decimal

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.platform.common.context import ActorType, ExecutionContext
from abren_one.platform.identity.models import User


@pytest.mark.django_db
class TestFinanceAPI:
    def setup_method(self) -> None:
        self.client = APIClient()
        self.user = User.objects.create_user(username="finance_officer", password="secretpassword")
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
                name="Horn Relief Finance",
                slug=f"horn-relief-{uuid.uuid4().hex[:6]}",
            )
        )
        self.org_id = self.org_result.organization_id

    def _create_account(self, code: str, name: str, account_type: str) -> str:
        resp = self.client.post(
            "/api/v1/finance/gl-accounts/",
            {"code": code, "name": name, "account_type": account_type, "currency": "ETB"},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert isinstance(resp.data, dict)
        return str(resp.data["account_id"])

    def test_account_creation_and_listing(self) -> None:
        # Create cash account
        resp = self.client.post(
            "/api/v1/finance/gl-accounts/",
            {
                "code": "1010",
                "name": "Operating Cash",
                "account_type": "asset",
                "currency": "USD",
                "description": "Primary checking account",
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert isinstance(resp.data, dict)
        acc_id = resp.data["account_id"]

        # Detail query
        detail_resp = self.client.get(
            f"/api/v1/finance/gl-accounts/{acc_id}/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert detail_resp.status_code == status.HTTP_200_OK
        assert isinstance(detail_resp.data, dict)
        assert detail_resp.data["code"] == "1010"

        # List query
        list_resp = self.client.get(
            "/api/v1/finance/gl-accounts/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert list_resp.status_code == status.HTTP_200_OK
        assert isinstance(list_resp.data, dict)
        assert list_resp.data["count"] == 1
        assert list_resp.data["limit"] == 100
        assert list_resp.data["offset"] == 0
        assert len(list_resp.data["results"]) == 1

    def test_journal_entry_post_and_trial_balance_api(self) -> None:
        # Create accounts
        cash_resp = self.client.post(
            "/api/v1/finance/gl-accounts/",
            {"code": "1010", "name": "Cash", "account_type": "asset", "currency": "ETB"},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        rev_resp = self.client.post(
            "/api/v1/finance/gl-accounts/",
            {"code": "4010", "name": "Grant Revenue", "account_type": "revenue", "currency": "ETB"},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )

        assert isinstance(cash_resp.data, dict)
        assert isinstance(rev_resp.data, dict)
        cash_id = cash_resp.data["account_id"]
        rev_id = rev_resp.data["account_id"]

        # Create draft journal entry
        je_resp = self.client.post(
            "/api/v1/finance/journal-entries/",
            {
                "entry_date": "2026-11-22",
                "memo": "Received UNICEF emergency grant",
                "currency": "ETB",
                "lines": [
                    {"account_id": cash_id, "debit": "75000.00", "credit": "0.00"},
                    {"account_id": rev_id, "debit": "0.00", "credit": "75000.00"},
                ],
                "post_immediately": False,
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert je_resp.status_code == status.HTTP_201_CREATED
        assert isinstance(je_resp.data, dict)
        entry_id = je_resp.data["journal_entry_id"]
        assert je_resp.data["entry_id"] == entry_id
        assert je_resp.data["status"] == "draft"

        # Post the entry
        post_resp = self.client.post(
            f"/api/v1/finance/journal-entries/{entry_id}/post/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert post_resp.status_code == status.HTTP_200_OK
        assert isinstance(post_resp.data, dict)
        assert post_resp.data["status"] == "posted"

        # Query Trial Balance
        tb_resp = self.client.get(
            "/api/v1/finance/trial-balance/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert tb_resp.status_code == status.HTTP_200_OK
        assert isinstance(tb_resp.data, dict)
        assert tb_resp.data["is_balanced"] is True
        assert Decimal(tb_resp.data["total_debits"]) == Decimal("75000.00")
        assert Decimal(tb_resp.data["total_credits"]) == Decimal("75000.00")

        # Reverse the journal entry
        rev_resp = self.client.post(
            f"/api/v1/finance/journal-entries/{entry_id}/reverse/",
            {"reason": "Incorrect allocation category"},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert rev_resp.status_code == status.HTTP_200_OK
        assert isinstance(rev_resp.data, dict)
        assert rev_resp.data["reversal_entry_number"].startswith("REV-")

    def test_journal_entry_reports_fiscal_period(self) -> None:
        """Journal entries are labelled with the organization's fiscal year/period.

        The default organization fiscal year starts on 8 July (Ethiopian
        calendar), so an entry dated 2026-11-22 falls in fiscal year 2026/27,
        period 5 (8 Nov - 7 Dec).
        """
        cash_resp = self.client.post(
            "/api/v1/finance/gl-accounts/",
            {"code": "1010", "name": "Cash", "account_type": "asset", "currency": "ETB"},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        rev_resp = self.client.post(
            "/api/v1/finance/gl-accounts/",
            {"code": "4010", "name": "Grant Revenue", "account_type": "revenue", "currency": "ETB"},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert isinstance(cash_resp.data, dict)
        assert isinstance(rev_resp.data, dict)

        je_resp = self.client.post(
            "/api/v1/finance/journal-entries/",
            {
                "entry_date": "2026-11-22",
                "memo": "Fiscal labelling check",
                "currency": "ETB",
                "lines": [
                    {"account_id": cash_resp.data["account_id"], "debit": "100.00", "credit": "0.00"},
                    {"account_id": rev_resp.data["account_id"], "debit": "0.00", "credit": "100.00"},
                ],
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert je_resp.status_code == status.HTTP_201_CREATED
        assert isinstance(je_resp.data, dict)
        entry_id = je_resp.data["journal_entry_id"]

        detail = self.client.get(
            f"/api/v1/finance/journal-entries/{entry_id}/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert detail.status_code == status.HTTP_200_OK
        assert isinstance(detail.data, dict)
        assert detail.data["fiscal_year"] == "2026/27"
        assert detail.data["fiscal_period"] == 5

        listing = self.client.get(
            "/api/v1/finance/journal-entries/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert listing.status_code == status.HTTP_200_OK
        assert isinstance(listing.data, dict)
        row = listing.data["results"][0]
        assert row["fiscal_year"] == "2026/27"
        assert row["fiscal_period"] == 5

    def test_fiscal_period_close_list_and_reopen_api(self) -> None:
        """Closing the current period blocks same-day postings; reopening restores them."""
        from django.utils import timezone

        from abren_one.modules.finance.domain.fiscal_calendar import resolve_fiscal_period

        today = timezone.localdate()
        current = resolve_fiscal_period(today, start_month=7, start_day=8)

        list_resp = self.client.get(
            "/api/v1/finance/fiscal-periods/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert list_resp.status_code == status.HTTP_200_OK
        assert isinstance(list_resp.data, list)
        assert len(list_resp.data) == 12
        assert all(item["is_closed"] is False for item in list_resp.data)

        close_resp = self.client.post(
            "/api/v1/finance/fiscal-periods/close/",
            {"fiscal_year": current.fiscal_year_label, "fiscal_period": current.number},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert close_resp.status_code == status.HTTP_200_OK
        assert isinstance(close_resp.data, dict)
        assert close_resp.data["is_closed"] is True

        cash_id = self._create_account("1010", "Cash", "asset")
        revenue_id = self._create_account("4010", "Grant Revenue", "revenue")

        blocked = self.client.post(
            "/api/v1/finance/journal-entries/",
            {
                "entry_date": today.isoformat(),
                "memo": "Blocked by closed period",
                "currency": "ETB",
                "lines": [
                    {"account_id": cash_id, "debit": "100.00", "credit": "0.00"},
                    {"account_id": revenue_id, "debit": "0.00", "credit": "100.00"},
                ],
                "post_immediately": True,
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert blocked.status_code == status.HTTP_400_BAD_REQUEST
        assert isinstance(blocked.data, dict)
        assert blocked.data["code"] == "domain_error"

        listing = self.client.get(
            "/api/v1/finance/fiscal-periods/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert listing.status_code == status.HTTP_200_OK
        assert isinstance(listing.data, list)
        closed = [item for item in listing.data if item["is_closed"]]
        assert len(closed) == 1
        assert closed[0]["fiscal_period"] == current.number

        reopen_resp = self.client.post(
            "/api/v1/finance/fiscal-periods/reopen/",
            {"fiscal_year": current.fiscal_year_label, "fiscal_period": current.number},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert reopen_resp.status_code == status.HTTP_200_OK
        assert isinstance(reopen_resp.data, dict)
        assert reopen_resp.data["is_closed"] is False

        allowed = self.client.post(
            "/api/v1/finance/journal-entries/",
            {
                "entry_date": today.isoformat(),
                "memo": "Allowed after reopen",
                "currency": "ETB",
                "lines": [
                    {"account_id": cash_id, "debit": "100.00", "credit": "0.00"},
                    {"account_id": revenue_id, "debit": "0.00", "credit": "100.00"},
                ],
                "post_immediately": True,
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert allowed.status_code == status.HTTP_201_CREATED

    def test_unauthorized_without_organization_context(self) -> None:
        resp = self.client.get("/api/v1/finance/gl-accounts/")
        assert resp.status_code == status.HTTP_403_FORBIDDEN

    def test_rbac_permission_denial_for_member_role(self) -> None:
        from abren_one.modules.organizations.public import AddMemberInput, add_member

        member_user = User.objects.create_user(username="junior_member", password="password123")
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

        # Member can view accounts
        resp_view = member_client.get(
            "/api/v1/finance/gl-accounts/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp_view.status_code == status.HTTP_200_OK

        # Member cannot create account (403 Forbidden)
        resp_create = member_client.post(
            "/api/v1/finance/gl-accounts/",
            {
                "code": "1999",
                "name": "Member Created Account",
                "account_type": "asset",
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp_create.status_code == status.HTTP_403_FORBIDDEN

        # Member can view fiscal periods but cannot manage (close) them
        resp_periods = member_client.get(
            "/api/v1/finance/fiscal-periods/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp_periods.status_code == status.HTTP_200_OK

        resp_close = member_client.post(
            "/api/v1/finance/fiscal-periods/close/",
            {"fiscal_year": "2026/27", "fiscal_period": 5},
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert resp_close.status_code == status.HTTP_403_FORBIDDEN

    def test_ledger_integrity_endpoint_healthy_and_violation(self) -> None:
        from datetime import date
        from decimal import Decimal

        from abren_one.modules.finance.domain.value_objects import JournalEntryStatus
        from abren_one.modules.finance.models import GLAccount, JournalEntry, JournalLine

        cash = GLAccount.objects.create(
            organization_id=self.org_id,
            code="1010",
            name="Cash",
            account_type="asset",
            currency="ETB",
        )
        revenue = GLAccount.objects.create(
            organization_id=self.org_id,
            code="4010",
            name="Revenue",
            account_type="revenue",
            currency="ETB",
        )

        # Balanced posted entry -> healthy
        je_resp = self.client.post(
            "/api/v1/finance/journal-entries/",
            {
                "entry_date": date.today().isoformat(),
                "memo": "Balanced entry",
                "currency": "ETB",
                "lines": [
                    {"account_id": str(cash.id), "debit": "100.00", "credit": "0.00"},
                    {"account_id": str(revenue.id), "debit": "0.00", "credit": "100.00"},
                ],
                "post_immediately": True,
            },
            format="json",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert je_resp.status_code == status.HTTP_201_CREATED

        healthy_resp = self.client.get(
            "/api/v1/finance/ledger-integrity/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert healthy_resp.status_code == status.HTTP_200_OK
        assert healthy_resp.data == {
            "organization_id": str(self.org_id),
            "entries_checked": 1,
            "is_healthy": True,
            "violations": [],
        }

        # Introduce an unbalanced posted entry directly -> violations reported
        broken = JournalEntry.objects.create(
            organization_id=self.org_id,
            entry_number="JE-BROKEN-API",
            entry_date=date.today(),
            status=JournalEntryStatus.POSTED.value,
        )
        JournalLine.objects.create(journal_entry=broken, account=cash, debit=Decimal("25.00"))

        broken_resp = self.client.get(
            "/api/v1/finance/ledger-integrity/",
            HTTP_X_ORGANIZATION_ID=str(self.org_id),
        )
        assert broken_resp.status_code == status.HTTP_200_OK
        assert isinstance(broken_resp.data, dict)
        assert broken_resp.data["is_healthy"] is False
        assert broken_resp.data["entries_checked"] == 2
        kinds = {v["kind"] for v in broken_resp.data["violations"]}
        assert "unbalanced_entry" in kinds
        assert "trial_balance" in kinds

        # Missing org header denied
        no_org_resp = self.client.get("/api/v1/finance/ledger-integrity/")
        assert no_org_resp.status_code == status.HTTP_403_FORBIDDEN
