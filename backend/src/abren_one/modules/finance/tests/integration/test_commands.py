import uuid
from datetime import date
from decimal import Decimal

import pytest
from django.apps import apps
from django.db import IntegrityError
from django.utils import timezone

from abren_one.modules.finance.domain.exceptions import (
    FinanceDomainError,
    FiscalPeriodClosedError,
    FiscalPeriodNotClosedError,
    GLAccountNotFoundError,
    ImmutableJournalEntryError,
    InvalidGLAccountTypeError,
    UnbalancedJournalEntryError,
)
from abren_one.modules.finance.domain.fiscal_calendar import resolve_fiscal_period
from abren_one.modules.finance.models import FiscalPeriodClose, GLAccount, JournalEntry, JournalLine
from abren_one.modules.finance.public import (
    CloseFiscalPeriodInput,
    CreateGLAccountInput,
    CreateJournalEntryInput,
    GLAccountType,
    JournalEntryStatus,
    JournalLineInput,
    PostJournalEntryInput,
    ReopenFiscalPeriodInput,
    ReverseJournalEntryInput,
    close_fiscal_period,
    create_gl_account,
    create_journal_entry,
    get_gl_account,
    get_gl_account_by_code,
    get_journal_entry,
    get_trial_balance,
    list_fiscal_periods,
    list_gl_accounts,
    post_journal_entry,
    reopen_fiscal_period,
    reverse_journal_entry,
)
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.platform.audit.models import AuditEvent
from abren_one.platform.common.context import ActorType, ExecutionContext


@pytest.fixture
def org_context() -> tuple[uuid.UUID, ExecutionContext]:
    actor_id = uuid.uuid4()
    corr_id = uuid.uuid4()
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=corr_id,
    )
    org_res = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name="Emergency Relief NGO",
            slug="emergency-relief-ngo",
        )
    )
    ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=actor_id,
        organization_id=org_res.organization_id,
        correlation_id=corr_id,
        actor_role="admin",
    )
    return org_res.organization_id, ctx


@pytest.mark.django_db
class TestAccountCommands:
    def test_create_gl_account_success(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        res = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="1010",
                name="Operating Cash",
                account_type=GLAccountType.ASSET.value,
                currency="USD",
            )
        )
        assert res.code == "1010"
        assert res.account_type == "asset"

        # Verify query
        acc = get_gl_account(res.account_id, ctx)
        assert acc.code == "1010"
        assert acc.name == "Operating Cash"

        # Verify audit event
        assert AuditEvent.objects.filter(action="finance.gl_account.created", target_id=res.account_id).exists()

    def test_reject_duplicate_account_code(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="1010",
                name="Cash Account",
                account_type=GLAccountType.ASSET.value,
            )
        )
        with pytest.raises(FinanceDomainError, match="already exists"):
            create_gl_account(
                CreateGLAccountInput(
                    context=ctx,
                    code="1010",
                    name="Duplicate Cash",
                    account_type=GLAccountType.ASSET.value,
                )
            )


@pytest.mark.django_db
class TestCreateGLAccountBranches:
    """Covers every failure branch of the create_gl_account command."""

    def test_rejects_missing_organization_context(self):
        ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))

    def test_rejects_inactive_organization(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        organization_model = apps.get_model("organizations", "Organization")
        organization_model.objects.filter(id=org_id).update(status="suspended")

        with pytest.raises(FinanceDomainError, match="inactive or suspended"):
            create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))

        assert not GLAccount.objects.filter(organization_id=org_id, code="1010").exists()

    def test_rejects_invalid_account_type(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(InvalidGLAccountTypeError, match="Invalid account type"):
            create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash", account_type="bogus"))

    def test_rejects_blank_code(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(FinanceDomainError, match="Account code cannot be empty"):
            create_gl_account(CreateGLAccountInput(context=ctx, code="   ", name="Cash"))
        assert not GLAccount.objects.filter(organization_id=ctx.organization_id).exists()

    def test_rejects_blank_name(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(FinanceDomainError, match="Account name cannot be empty"):
            create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="   "))

    def test_creates_child_account_with_valid_parent(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        parent = create_gl_account(
            CreateGLAccountInput(context=ctx, code="1000", name="Current Assets", account_type="asset")
        )
        child = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="1010",
                name="Cash",
                account_type="asset",
                parent_id=parent.account_id,
            )
        )
        persisted = GLAccount.objects.get(id=child.account_id)
        assert persisted.parent_id == parent.account_id

    def test_rejects_unknown_parent(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(FinanceDomainError, match="Parent account not found"):
            create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash", parent_id=uuid.uuid4()))


@pytest.mark.django_db
class TestGetAndListGLAccountQueries:
    """Covers the organisation-context, not-found, filter and search branches."""

    def test_get_requires_organization_context(self):
        ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            get_gl_account(uuid.uuid4(), ctx)

    def test_get_not_found_in_organization(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        with pytest.raises(GLAccountNotFoundError, match="Account not found in this organization"):
            get_gl_account(uuid.uuid4(), ctx)

    def test_list_requires_organization_context(self):
        ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            list_gl_accounts(ctx)

    def test_list_filters_by_type_active_flag_and_search(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        cash = create_gl_account(
            CreateGLAccountInput(context=ctx, code="1010", name="Operating Cash", account_type="asset")
        )
        create_gl_account(
            CreateGLAccountInput(context=ctx, code="4010", name="Donation Revenue", account_type="revenue")
        )
        GLAccount.objects.filter(id=cash.account_id).update(is_active=False)

        assert [a.code for a in list_gl_accounts(ctx)] == ["1010", "4010"]

        # account_type filter branch
        assert [a.code for a in list_gl_accounts(ctx, account_type="revenue")] == ["4010"]

        # is_active filter branches (True and False)
        assert [a.code for a in list_gl_accounts(ctx, is_active=True)] == ["4010"]
        assert [a.code for a in list_gl_accounts(ctx, is_active=False)] == ["1010"]

        # search branch matches either code or name (case-insensitive)
        assert [a.code for a in list_gl_accounts(ctx, search="1010")] == ["1010"]
        assert [a.code for a in list_gl_accounts(ctx, search="donation")] == ["4010"]
        # whitespace-only search is treated as no search term
        assert [a.code for a in list_gl_accounts(ctx, search="   ")] == ["1010", "4010"]


@pytest.mark.django_db
class TestJournalEntryLifecycle:
    def test_draft_post_and_trial_balance(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context

        # 1. Create accounts
        cash = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="1010",
                name="Operating Cash",
                account_type=GLAccountType.ASSET.value,
            )
        )
        donations = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="4010",
                name="Donation Revenue",
                account_type=GLAccountType.REVENUE.value,
            )
        )

        # 2. Create balanced draft entry
        je_res = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Initial donor grant funding",
                currency="ETB",
                lines=[
                    JournalLineInput(
                        account_id=cash.account_id,
                        debit=Decimal("25000.00"),
                        credit=Decimal("0.00"),
                    ),
                    JournalLineInput(
                        account_id=donations.account_id,
                        debit=Decimal("0.00"),
                        credit=Decimal("25000.00"),
                    ),
                ],
                post_immediately=False,
            )
        )
        assert je_res.status == JournalEntryStatus.DRAFT.value
        assert je_res.total_debits == Decimal("25000.00")
        assert je_res.total_credits == Decimal("25000.00")

        # 3. Before posting, Trial Balance has no posted entries
        tb_before = get_trial_balance(ctx)
        assert tb_before.total_debits == Decimal("0.00")
        assert tb_before.total_credits == Decimal("0.00")

        # 4. Post journal entry
        post_res = post_journal_entry(
            PostJournalEntryInput(
                context=ctx,
                journal_entry_id=je_res.journal_entry_id,
            )
        )
        assert post_res.status == JournalEntryStatus.POSTED.value

        # Verify entry details
        entry = get_journal_entry(je_res.journal_entry_id, ctx)
        assert entry.status == JournalEntryStatus.POSTED.value
        assert len(entry.lines) == 2

        # 5. After posting, Trial Balance reflects the balances and is balanced
        tb_after = get_trial_balance(ctx)
        assert tb_after.is_balanced is True
        assert tb_after.total_debits == Decimal("25000.00")
        assert tb_after.total_credits == Decimal("25000.00")

        # Verify audit trail
        assert AuditEvent.objects.filter(
            action="finance.journal_entry.posted",
            target_id=je_res.journal_entry_id,
        ).exists()

    def test_reject_unbalanced_journal_entry(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        cash = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="1010",
                name="Cash",
                account_type=GLAccountType.ASSET.value,
            )
        )
        donations = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="4010",
                name="Donations",
                account_type=GLAccountType.REVENUE.value,
            )
        )

        with pytest.raises(UnbalancedJournalEntryError, match="unbalanced"):
            create_journal_entry(
                CreateJournalEntryInput(
                    context=ctx,
                    entry_date=date(2026, 11, 22),
                    memo="Faulty unbalanced entry",
                    lines=[
                        JournalLineInput(
                            account_id=cash.account_id,
                            debit=Decimal("1000.00"),
                            credit=Decimal("0.00"),
                        ),
                        JournalLineInput(
                            account_id=donations.account_id,
                            debit=Decimal("0.00"),
                            credit=Decimal("500.00"),
                        ),
                    ],
                )
            )

    def test_reverse_journal_entry(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        cash = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="1010",
                name="Cash",
                account_type=GLAccountType.ASSET.value,
            )
        )
        expense = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="5010",
                name="Supplies Expense",
                account_type=GLAccountType.EXPENSE.value,
            )
        )

        # Create & post entry
        je_res = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Incorrect supplies purchase",
                lines=[
                    JournalLineInput(account_id=expense.account_id, debit=Decimal("1200.00")),
                    JournalLineInput(account_id=cash.account_id, credit=Decimal("1200.00")),
                ],
                post_immediately=True,
            )
        )

        # Reverse the posted entry
        rev_res = reverse_journal_entry(
            ReverseJournalEntryInput(
                context=ctx,
                journal_entry_id=je_res.journal_entry_id,
                reason="Vendor refunded invoice",
            )
        )
        assert rev_res.reversal_entry_number.startswith("REV-")

        # Verify original entry is marked REVERSED
        orig = get_journal_entry(je_res.journal_entry_id, ctx)
        assert orig.status == JournalEntryStatus.REVERSED.value

        # Verify reversal entry is POSTED with inverted debits and credits
        rev = get_journal_entry(rev_res.reversal_entry_id, ctx)
        assert rev.status == JournalEntryStatus.POSTED.value
        assert rev.reversal_of_id == orig.id

        # Trial balance should net out to zero
        tb = get_trial_balance(ctx)
        assert tb.is_balanced is True
        assert tb.total_debits == Decimal("0.00")
        assert tb.total_credits == Decimal("0.00")

    def test_cannot_reverse_already_reversed_entry(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        cash = create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))
        rev_acc = create_gl_account(
            CreateGLAccountInput(context=ctx, code="4010", name="Donations", account_type="revenue")
        )

        je_res = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Entry to reverse twice",
                lines=[
                    JournalLineInput(account_id=cash.account_id, debit=Decimal("100.00")),
                    JournalLineInput(account_id=rev_acc.account_id, credit=Decimal("100.00")),
                ],
                post_immediately=True,
            )
        )

        reverse_journal_entry(
            ReverseJournalEntryInput(
                context=ctx,
                journal_entry_id=je_res.journal_entry_id,
                reason="First reversal",
            )
        )

        with pytest.raises(ImmutableJournalEntryError, match="Only posted journal entries can be reversed"):
            reverse_journal_entry(
                ReverseJournalEntryInput(
                    context=ctx,
                    journal_entry_id=je_res.journal_entry_id,
                    reason="Second reversal attempt",
                )
            )


@pytest.mark.django_db
class TestDatabaseConstraints:
    def test_check_constraint_rejects_line_with_both_debit_and_credit(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        org_id, ctx = org_context
        acc = create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))
        entry_res = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Valid entry",
                lines=[
                    JournalLineInput(account_id=acc.account_id, debit=Decimal("50.00")),
                    JournalLineInput(account_id=acc.account_id, credit=Decimal("50.00")),
                ],
            )
        )

        with pytest.raises(IntegrityError):
            JournalLine.objects.create(
                journal_entry_id=entry_res.journal_entry_id,
                account_id=acc.account_id,
                debit=Decimal("10.00"),
                credit=Decimal("10.00"),  # Violates finance_line_debit_xor_credit constraint
            )

    def test_posted_journal_entry_and_lines_are_immutable(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        org_id, ctx = org_context
        cash = create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))
        rev = create_gl_account(CreateGLAccountInput(context=ctx, code="4010", name="Revenue", account_type="revenue"))

        entry_res = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Posted entry",
                lines=[
                    JournalLineInput(account_id=cash.account_id, debit=Decimal("200.00")),
                    JournalLineInput(account_id=rev.account_id, credit=Decimal("200.00")),
                ],
                post_immediately=True,
            )
        )
        entry = JournalEntry.objects.get(id=entry_res.journal_entry_id)
        line = entry.lines.first()
        assert line is not None

        # Cannot delete posted entry
        with pytest.raises(ImmutableJournalEntryError, match="cannot be deleted"):
            entry.delete()

        # Cannot modify posted entry fields
        entry.memo = "Tampered memo"
        with pytest.raises(ImmutableJournalEntryError, match="cannot be modified"):
            entry.save()

        # Cannot delete or modify lines belonging to posted entry
        with pytest.raises(ImmutableJournalEntryError, match="cannot be deleted"):
            line.delete()

        line.memo = "Tampered line memo"
        with pytest.raises(ImmutableJournalEntryError, match="cannot be modified"):
            line.save()

    def test_soft_reference_validation_rejects_foreign_tenant_or_nonexistent_ids(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        org_id, ctx = org_context
        cash = create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))
        rev = create_gl_account(CreateGLAccountInput(context=ctx, code="4010", name="Revenue", account_type="revenue"))

        fake_program_id = uuid.uuid4()
        with pytest.raises(FinanceDomainError, match=f"Program {fake_program_id} not found"):
            create_journal_entry(
                CreateJournalEntryInput(
                    context=ctx,
                    entry_date=date(2026, 11, 22),
                    memo="Invalid program reference",
                    lines=[
                        JournalLineInput(account_id=cash.account_id, debit=Decimal("100.00")),
                        JournalLineInput(account_id=rev.account_id, credit=Decimal("100.00")),
                    ],
                    program_id=fake_program_id,
                )
            )

    def test_permission_denial_for_member_role(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        from django.core.exceptions import PermissionDenied

        org_id, _ = org_context
        member_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_id,
            correlation_id=uuid.uuid4(),
            actor_role="member",
        )

        with pytest.raises(PermissionDenied, match="Permission 'finance:accounts:manage' denied"):
            create_gl_account(
                CreateGLAccountInput(
                    context=member_ctx,
                    code="9999",
                    name="Unauthorized Account",
                )
            )


@pytest.mark.django_db
class TestGetAccountByCode:
    def test_get_gl_account_by_code_success(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        created = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code="1200",
                name="Inventory Asset",
                account_type=GLAccountType.ASSET.value,
                currency="USD",
            )
        )
        res = get_gl_account_by_code(org_id, "1200")
        assert res.id == created.account_id
        assert res.code == "1200"
        assert res.name == "Inventory Asset"
        assert res.account_type == "asset"
        assert res.currency == "USD"
        assert res.is_active is True

    def test_get_gl_account_by_code_not_found(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, _ = org_context
        with pytest.raises(GLAccountNotFoundError, match="Account with code '9999' not found"):
            get_gl_account_by_code(org_id, "9999")

    def test_get_gl_account_by_code_tenant_isolated(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_a_id, ctx_a = org_context
        create_gl_account(
            CreateGLAccountInput(
                context=ctx_a,
                code="1200",
                name="Org A Inventory",
                account_type=GLAccountType.ASSET.value,
            )
        )
        # Create Org B
        init_ctx = ExecutionContext(
            actor_type=ActorType.SYSTEM,
            actor_id=None,
            organization_id=None,
            correlation_id=uuid.uuid4(),
        )
        org_b_res = create_organization(
            CreateOrganizationInput(
                context=init_ctx,
                name="Other Organization",
                slug=f"other-{uuid.uuid4().hex[:6]}",
            )
        )
        org_b_id = org_b_res.organization_id

        # Querying Org B for code '1200' must raise GLAccountNotFoundError
        with pytest.raises(GLAccountNotFoundError):
            get_gl_account_by_code(org_b_id, "1200")


@pytest.mark.django_db
class TestFiscalPeriodClose:
    """The default organization fiscal year starts 8 July, so 2026-11-22 is FY2026/27 period 5."""

    def _accounts(self, ctx: ExecutionContext):
        cash = create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))
        revenue = create_gl_account(
            CreateGLAccountInput(context=ctx, code="4010", name="Revenue", account_type="revenue")
        )
        return cash, revenue

    def test_close_period_records_close_and_audit(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        result = close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))
        assert result.fiscal_year == "2026/27"
        assert result.fiscal_period == 5
        assert result.is_closed is True
        assert FiscalPeriodClose.objects.filter(fiscal_year_label="2026/27", period_number=5).exists()
        assert AuditEvent.objects.filter(action="finance.fiscal_period.closed").exists()

    def test_closing_an_already_closed_period_is_rejected(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))
        with pytest.raises(FiscalPeriodClosedError, match="already closed"):
            close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))

    def test_posting_into_a_closed_period_is_rejected(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        cash, revenue = self._accounts(ctx)
        close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))

        # Immediate posting into the closed period is blocked.
        with pytest.raises(FiscalPeriodClosedError, match="closed"):
            create_journal_entry(
                CreateJournalEntryInput(
                    context=ctx,
                    entry_date=date(2026, 11, 22),
                    memo="Post into closed period",
                    lines=[
                        JournalLineInput(account_id=cash.account_id, debit=Decimal("100.00")),
                        JournalLineInput(account_id=revenue.account_id, credit=Decimal("100.00")),
                    ],
                    post_immediately=True,
                )
            )

        # Drafting into the closed period is allowed; posting the draft later is blocked.
        draft = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Draft in closed period",
                lines=[
                    JournalLineInput(account_id=cash.account_id, debit=Decimal("100.00")),
                    JournalLineInput(account_id=revenue.account_id, credit=Decimal("100.00")),
                ],
            )
        )
        with pytest.raises(FiscalPeriodClosedError, match="closed"):
            post_journal_entry(PostJournalEntryInput(context=ctx, journal_entry_id=draft.journal_entry_id))

    def test_reversal_into_a_closed_period_is_rejected(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        cash, revenue = self._accounts(ctx)
        entry = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Posted before closing",
                lines=[
                    JournalLineInput(account_id=cash.account_id, debit=Decimal("100.00")),
                    JournalLineInput(account_id=revenue.account_id, credit=Decimal("100.00")),
                ],
                post_immediately=True,
            )
        )

        # Reversals post into the current period; close it and confirm reversal is blocked.
        current = resolve_fiscal_period(timezone.localdate(), start_month=7, start_day=8)
        close_fiscal_period(
            CloseFiscalPeriodInput(
                context=ctx,
                fiscal_year=current.fiscal_year_label,
                fiscal_period=current.number,
            )
        )
        with pytest.raises(FiscalPeriodClosedError, match="closed"):
            reverse_journal_entry(
                ReverseJournalEntryInput(
                    context=ctx,
                    journal_entry_id=entry.journal_entry_id,
                    reason="Attempt reversal into closed period",
                )
            )

    def test_reopen_clears_close_and_audits(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        _, ctx = org_context
        close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))

        result = reopen_fiscal_period(ReopenFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))
        assert result.is_closed is False
        assert not FiscalPeriodClose.objects.filter(fiscal_year_label="2026/27", period_number=5).exists()
        assert AuditEvent.objects.filter(action="finance.fiscal_period.reopened").exists()

        # Posting is permitted again once the period is reopened.
        cash, revenue = self._accounts(ctx)
        je = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Allowed after reopen",
                lines=[
                    JournalLineInput(account_id=cash.account_id, debit=Decimal("50.00")),
                    JournalLineInput(account_id=revenue.account_id, credit=Decimal("50.00")),
                ],
                post_immediately=True,
            )
        )
        assert je.status == JournalEntryStatus.POSTED.value

    def test_reopening_a_period_that_is_not_closed_is_rejected(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        with pytest.raises(FiscalPeriodNotClosedError, match="not closed"):
            reopen_fiscal_period(ReopenFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))

    def test_list_fiscal_periods_reports_closed_status(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))

        periods = list_fiscal_periods(ctx, reference_date=date(2026, 11, 22))
        assert [p.fiscal_period for p in periods] == list(range(1, 13))
        assert all(p.fiscal_year == "2026/27" for p in periods)

        closed = [p for p in periods if p.is_closed]
        assert len(closed) == 1
        assert closed[0].fiscal_period == 5
        assert closed[0].start_date == date(2026, 11, 8)
        assert closed[0].end_date == date(2026, 12, 7)

    def test_trial_balance_scoped_by_fiscal_period(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        _, ctx = org_context
        cash, revenue = self._accounts(ctx)

        # Period 5 entry (8 Nov - 7 Dec 2026).
        create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="P5 entry",
                lines=[
                    JournalLineInput(account_id=cash.account_id, debit=Decimal("100.00")),
                    JournalLineInput(account_id=revenue.account_id, credit=Decimal("100.00")),
                ],
                post_immediately=True,
            )
        )
        # Period 6 entry (8 Dec 2026 - 7 Jan 2027).
        create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 12, 15),
                memo="P6 entry",
                lines=[
                    JournalLineInput(account_id=cash.account_id, debit=Decimal("250.00")),
                    JournalLineInput(account_id=revenue.account_id, credit=Decimal("250.00")),
                ],
                post_immediately=True,
            )
        )

        full = get_trial_balance(ctx)
        assert full.total_debits == Decimal("350.00")

        scoped = get_trial_balance(ctx, fiscal_year="2026/27", fiscal_period=5)
        assert scoped.is_balanced is True
        assert scoped.total_debits == Decimal("100.00")
        assert scoped.total_credits == Decimal("100.00")

        with pytest.raises(FinanceDomainError, match="Both fiscal_year and fiscal_period"):
            get_trial_balance(ctx, fiscal_year="2026/27")

    def test_closing_a_period_for_a_member_role_is_denied(
        self,
        org_context: tuple[uuid.UUID, ExecutionContext],
    ):
        from django.core.exceptions import PermissionDenied

        org_id, _ = org_context
        member_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=org_id,
            correlation_id=uuid.uuid4(),
            actor_role="member",
        )
        with pytest.raises(PermissionDenied, match="finance:periods:manage"):
            close_fiscal_period(CloseFiscalPeriodInput(context=member_ctx, fiscal_year="2026/27", fiscal_period=5))

    def test_close_and_reopen_guard_branches(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        org_id, ctx = org_context
        no_org_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        # Missing org context
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            close_fiscal_period(CloseFiscalPeriodInput(context=no_org_ctx, fiscal_year="2026/27", fiscal_period=5))
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            reopen_fiscal_period(ReopenFiscalPeriodInput(context=no_org_ctx, fiscal_year="2026/27", fiscal_period=5))

        # Invalid fiscal period / label
        with pytest.raises(FinanceDomainError):
            close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=13))
        with pytest.raises(FinanceDomainError):
            reopen_fiscal_period(ReopenFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=13))

        # Inactive organization
        apps.get_model("organizations", "Organization").objects.filter(id=org_id).update(status="suspended")
        with pytest.raises(FinanceDomainError, match="inactive or suspended"):
            close_fiscal_period(CloseFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))
        with pytest.raises(FinanceDomainError, match="inactive or suspended"):
            reopen_fiscal_period(ReopenFiscalPeriodInput(context=ctx, fiscal_year="2026/27", fiscal_period=5))


@pytest.mark.django_db
class TestJournalEntryGuardBranches:
    """Covers negative/error guard branches in create/post/reverse journal entry commands."""

    def test_create_post_reverse_guard_branches(self, org_context: tuple[uuid.UUID, ExecutionContext]):
        from abren_one.modules.finance.domain.exceptions import JournalEntryNotFoundError

        org_id, ctx = org_context
        no_org_ctx = ExecutionContext(
            actor_type=ActorType.USER,
            actor_id=uuid.uuid4(),
            organization_id=None,
            correlation_id=uuid.uuid4(),
            actor_role="admin",
        )

        # Missing org context across create/post/reverse
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            create_journal_entry(CreateJournalEntryInput(context=no_org_ctx, entry_date=date(2026, 11, 22), memo="x"))
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            post_journal_entry(PostJournalEntryInput(context=no_org_ctx, journal_entry_id=uuid.uuid4()))
        with pytest.raises(FinanceDomainError, match="Organization context is required"):
            reverse_journal_entry(
                ReverseJournalEntryInput(context=no_org_ctx, journal_entry_id=uuid.uuid4(), reason="x")
            )

        # Blank reason on reverse
        with pytest.raises(FinanceDomainError, match="A reason is required"):
            reverse_journal_entry(ReverseJournalEntryInput(context=ctx, journal_entry_id=uuid.uuid4(), reason="   "))

        # Not found on post/reverse
        with pytest.raises(JournalEntryNotFoundError):
            post_journal_entry(PostJournalEntryInput(context=ctx, journal_entry_id=uuid.uuid4()))
        with pytest.raises(JournalEntryNotFoundError):
            reverse_journal_entry(
                ReverseJournalEntryInput(context=ctx, journal_entry_id=uuid.uuid4(), reason="missing")
            )

        # Missing GL account on create
        with pytest.raises(GLAccountNotFoundError):
            create_journal_entry(
                CreateJournalEntryInput(
                    context=ctx,
                    entry_date=date(2026, 11, 22),
                    memo="Missing account",
                    lines=[
                        JournalLineInput(account_id=uuid.uuid4(), debit=Decimal("10.00")),
                        JournalLineInput(account_id=uuid.uuid4(), credit=Decimal("10.00")),
                    ],
                )
            )

        # Explicit entry_number and duplicate entry_number
        cash = create_gl_account(CreateGLAccountInput(context=ctx, code="1010", name="Cash"))
        rev = create_gl_account(CreateGLAccountInput(context=ctx, code="4010", name="Rev", account_type="revenue"))
        lines = [
            JournalLineInput(account_id=cash.account_id, debit=Decimal("25.00")),
            JournalLineInput(account_id=rev.account_id, credit=Decimal("25.00")),
        ]
        created = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=date(2026, 11, 22),
                memo="Custom num",
                entry_number="JE-CUSTOM-1",
                lines=lines,
            )
        )
        assert created.entry_number == "JE-CUSTOM-1"
        with pytest.raises(FinanceDomainError, match="already exists"):
            create_journal_entry(
                CreateJournalEntryInput(
                    context=ctx,
                    entry_date=date(2026, 11, 22),
                    memo="Dup num",
                    entry_number="JE-CUSTOM-1",
                    lines=lines,
                )
            )

        # Inactive organization across create/post/reverse
        apps.get_model("organizations", "Organization").objects.filter(id=org_id).update(status="suspended")
        with pytest.raises(FinanceDomainError, match="inactive or suspended"):
            create_journal_entry(
                CreateJournalEntryInput(context=ctx, entry_date=date(2026, 11, 22), memo="x", lines=lines)
            )
        with pytest.raises(FinanceDomainError, match="inactive or suspended"):
            post_journal_entry(PostJournalEntryInput(context=ctx, journal_entry_id=created.journal_entry_id))
        with pytest.raises(FinanceDomainError, match="inactive or suspended"):
            reverse_journal_entry(
                ReverseJournalEntryInput(context=ctx, journal_entry_id=created.journal_entry_id, reason="frozen")
            )
