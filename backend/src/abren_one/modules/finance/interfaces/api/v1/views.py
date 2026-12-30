import uuid

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from abren_one.modules.finance.application.commands.close_fiscal_period import (
    CloseFiscalPeriodInput,
)
from abren_one.modules.finance.application.commands.close_fiscal_period import (
    execute as close_fiscal_period,
)
from abren_one.modules.finance.application.commands.create_gl_account import (
    CreateGLAccountInput,
)
from abren_one.modules.finance.application.commands.create_gl_account import (
    execute as create_gl_account,
)
from abren_one.modules.finance.application.commands.create_journal_entry import (
    CreateJournalEntryInput,
    JournalLineInput,
)
from abren_one.modules.finance.application.commands.create_journal_entry import (
    execute as create_journal_entry,
)
from abren_one.modules.finance.application.commands.post_journal_entry import (
    PostJournalEntryInput,
)
from abren_one.modules.finance.application.commands.post_journal_entry import (
    execute as post_journal_entry,
)
from abren_one.modules.finance.application.commands.reopen_fiscal_period import (
    ReopenFiscalPeriodInput,
)
from abren_one.modules.finance.application.commands.reopen_fiscal_period import (
    execute as reopen_fiscal_period,
)
from abren_one.modules.finance.application.commands.reverse_journal_entry import (
    ReverseJournalEntryInput,
)
from abren_one.modules.finance.application.commands.reverse_journal_entry import (
    execute as reverse_journal_entry,
)
from abren_one.modules.finance.application.queries.get_gl_account import (
    execute as get_gl_account,
)
from abren_one.modules.finance.application.queries.get_journal_entry import (
    execute as get_journal_entry,
)
from abren_one.modules.finance.application.queries.get_trial_balance import (
    execute as get_trial_balance,
)
from abren_one.modules.finance.application.queries.list_fiscal_periods import (
    execute as list_fiscal_periods,
)
from abren_one.modules.finance.application.queries.list_gl_accounts import (
    execute_paginated as list_gl_accounts,
)
from abren_one.modules.finance.application.queries.list_journal_entries import (
    execute_paginated as list_journal_entries,
)
from abren_one.modules.finance.application.queries.verify_ledger_integrity import (
    execute as verify_ledger_integrity,
)
from abren_one.modules.finance.interfaces.api.v1.serializers import (
    CloseFiscalPeriodRequestSerializer,
    CreateGLAccountRequestSerializer,
    CreateJournalEntryRequestSerializer,
    FiscalPeriodSummaryResponseSerializer,
    GLAccountDetailResponseSerializer,
    GLAccountListQuerySerializer,
    JournalEntryDetailResponseSerializer,
    JournalEntryListQuerySerializer,
    LedgerIntegrityResponseSerializer,
    PaginatedGLAccountSummaryResponseSerializer,
    PaginatedJournalEntrySummaryResponseSerializer,
    ReopenFiscalPeriodRequestSerializer,
    ReverseJournalEntryRequestSerializer,
    TrialBalanceQuerySerializer,
    TrialBalanceResponseSerializer,
)
from abren_one.platform.authorization.permissions import require_permission
from abren_one.platform.common.context import build_execution_context
from abren_one.platform.common.query_params import parse_query_params
from abren_one.platform.tenancy.permissions import HasOrganizationContext


class GLAccountListCreateView(APIView):
    """List and create Chart of Accounts (§7.2)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("finance:accounts:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("finance:accounts:view")(),
        ]

    @extend_schema(
        tags=["Finance"],
        parameters=[GLAccountListQuerySerializer],
        responses={200: PaginatedGLAccountSummaryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(GLAccountListQuerySerializer, request)
        accounts = list_gl_accounts(
            context=ctx,
            account_type=query["account_type"],
            is_active=query["is_active"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        serializer = PaginatedGLAccountSummaryResponseSerializer(accounts)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Finance"],
        request=CreateGLAccountRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateGLAccountResponse",
                fields={
                    "account_id": serializers.UUIDField(),
                    "code": serializers.CharField(),
                    "name": serializers.CharField(),
                    "account_type": serializers.CharField(),
                    "currency": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateGLAccountRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = create_gl_account(
            CreateGLAccountInput(
                context=ctx,
                code=validated["code"],
                name=validated["name"],
                account_type=validated.get("account_type", "asset"),
                currency=validated.get("currency") or "",
                description=validated.get("description", ""),
                parent_id=validated.get("parent_id"),
            )
        )
        return Response(
            {
                "account_id": str(result.account_id),
                "code": result.code,
                "name": result.name,
                "account_type": result.account_type,
                "currency": result.currency,
            },
            status=status.HTTP_201_CREATED,
        )


class GLAccountDetailView(APIView):
    """Retrieve an account by ID (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:accounts:view"),
    ]

    @extend_schema(
        tags=["Finance"],
        responses={200: GLAccountDetailResponseSerializer},
    )
    def get(self, request: Request, account_id: uuid.UUID) -> Response:
        ctx = build_execution_context(request)
        account = get_gl_account(account_id=account_id, context=ctx)
        serializer = GLAccountDetailResponseSerializer(account)
        return Response(serializer.data, status=status.HTTP_200_OK)


class JournalEntryListCreateView(APIView):
    """List and create journal entries (§7.2)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("finance:journal_entries:create")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("finance:journal_entries:view")(),
        ]

    @extend_schema(
        tags=["Finance"],
        parameters=[JournalEntryListQuerySerializer],
        responses={200: PaginatedJournalEntrySummaryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(JournalEntryListQuerySerializer, request)
        entries = list_journal_entries(
            context=ctx,
            status=query["status"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        serializer = PaginatedJournalEntrySummaryResponseSerializer(entries)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Finance"],
        request=CreateJournalEntryRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateJournalEntryResponse",
                fields={
                    "journal_entry_id": serializers.UUIDField(),
                    "entry_id": serializers.UUIDField(),
                    "entry_number": serializers.CharField(),
                    "status": serializers.CharField(),
                    "total_debits": serializers.CharField(),
                    "total_credits": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateJournalEntryRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        line_inputs = [
            JournalLineInput(
                account_id=line["account_id"],
                debit=line["debit"],
                credit=line["credit"],
                memo=line.get("memo", ""),
            )
            for line in validated["lines"]
        ]

        result = create_journal_entry(
            CreateJournalEntryInput(
                context=ctx,
                entry_date=validated["entry_date"],
                memo=validated["memo"],
                currency=validated.get("currency") or "",
                lines=line_inputs,
                entry_number=validated.get("entry_number", ""),
                source_document=validated.get("source_document", ""),
                program_id=validated.get("program_id"),
                grant_id=validated.get("grant_id"),
                donation_id=validated.get("donation_id"),
                post_immediately=validated.get("post_immediately", False),
            )
        )
        return Response(
            {
                "journal_entry_id": str(result.journal_entry_id),
                "entry_id": str(result.journal_entry_id),
                "entry_number": result.entry_number,
                "status": result.status,
                "total_debits": str(result.total_debits),
                "total_credits": str(result.total_credits),
            },
            status=status.HTTP_201_CREATED,
        )


class JournalEntryDetailView(APIView):
    """Retrieve full journal entry details with lines (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:journal_entries:view"),
    ]

    @extend_schema(
        tags=["Finance"],
        responses={200: JournalEntryDetailResponseSerializer},
    )
    def get(self, request: Request, journal_entry_id: uuid.UUID) -> Response:
        ctx = build_execution_context(request)
        entry = get_journal_entry(journal_entry_id=journal_entry_id, context=ctx)
        serializer = JournalEntryDetailResponseSerializer(entry)
        return Response(serializer.data, status=status.HTTP_200_OK)


class JournalEntryPostView(APIView):
    """Post a draft journal entry to the ledger (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:journal_entries:post"),
    ]

    @extend_schema(
        tags=["Finance"],
        request=None,
        responses={
            200: inline_serializer(
                "PostJournalEntryResponse",
                fields={
                    "journal_entry_id": serializers.UUIDField(),
                    "entry_number": serializers.CharField(),
                    "status": serializers.CharField(),
                    "posted_at": serializers.DateTimeField(allow_null=True),
                },
            )
        },
    )
    def post(self, request: Request, journal_entry_id: uuid.UUID) -> Response:
        ctx = build_execution_context(request)
        result = post_journal_entry(
            PostJournalEntryInput(
                context=ctx,
                journal_entry_id=journal_entry_id,
            )
        )
        return Response(
            {
                "journal_entry_id": str(result.journal_entry_id),
                "entry_number": result.entry_number,
                "status": result.status,
                "posted_at": result.posted_at,
            },
            status=status.HTTP_200_OK,
        )


class JournalEntryReverseView(APIView):
    """Reverse a posted journal entry with offsetting lines (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:journal_entries:reverse"),
    ]

    @extend_schema(
        tags=["Finance"],
        request=ReverseJournalEntryRequestSerializer,
        responses={
            200: inline_serializer(
                "ReverseJournalEntryResponse",
                fields={
                    "original_entry_id": serializers.UUIDField(),
                    "original_entry_number": serializers.CharField(),
                    "reversal_entry_id": serializers.UUIDField(),
                    "reversal_entry_number": serializers.CharField(),
                    "reversed_at": serializers.DateTimeField(allow_null=True),
                },
            )
        },
    )
    def post(self, request: Request, journal_entry_id: uuid.UUID) -> Response:
        serializer = ReverseJournalEntryRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data["reason"]

        ctx = build_execution_context(request)
        result = reverse_journal_entry(
            ReverseJournalEntryInput(
                context=ctx,
                journal_entry_id=journal_entry_id,
                reason=reason,
            )
        )
        return Response(
            {
                "original_entry_id": str(result.original_entry_id),
                "original_entry_number": result.original_entry_number,
                "reversal_entry_id": str(result.reversal_entry_id),
                "reversal_entry_number": result.reversal_entry_number,
                "reversed_at": result.reversed_at,
            },
            status=status.HTTP_200_OK,
        )


class TrialBalanceView(APIView):
    """Retrieve the Trial Balance for the active organization (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:trial_balance:view"),
    ]

    @extend_schema(
        tags=["Finance"],
        parameters=[TrialBalanceQuerySerializer],
        responses={200: TrialBalanceResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(TrialBalanceQuerySerializer, request)
        tb = get_trial_balance(
            context=ctx,
            currency=query.get("currency"),
            fiscal_year=query.get("fiscal_year"),
            fiscal_period=query.get("fiscal_period"),
        )
        serializer = TrialBalanceResponseSerializer(tb)
        return Response(serializer.data, status=status.HTTP_200_OK)


class FiscalPeriodListView(APIView):
    """List the fiscal periods of the active organization's current fiscal year (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:periods:view"),
    ]

    @extend_schema(
        tags=["Finance"],
        responses={200: FiscalPeriodSummaryResponseSerializer(many=True)},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        periods = list_fiscal_periods(context=ctx)
        serializer = FiscalPeriodSummaryResponseSerializer(periods, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class FiscalPeriodCloseView(APIView):
    """Close a monthly fiscal period, locking it against new postings (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:periods:manage"),
    ]

    @extend_schema(
        tags=["Finance"],
        request=CloseFiscalPeriodRequestSerializer,
        responses={
            200: inline_serializer(
                "CloseFiscalPeriodResponse",
                fields={
                    "fiscal_year": serializers.CharField(),
                    "fiscal_period": serializers.IntegerField(),
                    "is_closed": serializers.BooleanField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CloseFiscalPeriodRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = close_fiscal_period(
            CloseFiscalPeriodInput(
                context=ctx,
                fiscal_year=validated["fiscal_year"],
                fiscal_period=validated["fiscal_period"],
            )
        )
        return Response(
            {
                "fiscal_year": result.fiscal_year,
                "fiscal_period": result.fiscal_period,
                "is_closed": result.is_closed,
            },
            status=status.HTTP_200_OK,
        )


class FiscalPeriodReopenView(APIView):
    """Reopen a closed monthly fiscal period, allowing postings into it again (§7.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:periods:manage"),
    ]

    @extend_schema(
        tags=["Finance"],
        request=ReopenFiscalPeriodRequestSerializer,
        responses={
            200: inline_serializer(
                "ReopenFiscalPeriodResponse",
                fields={
                    "fiscal_year": serializers.CharField(),
                    "fiscal_period": serializers.IntegerField(),
                    "is_closed": serializers.BooleanField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = ReopenFiscalPeriodRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = reopen_fiscal_period(
            ReopenFiscalPeriodInput(
                context=ctx,
                fiscal_year=validated["fiscal_year"],
                fiscal_period=validated["fiscal_period"],
            )
        )
        return Response(
            {
                "fiscal_year": result.fiscal_year,
                "fiscal_period": result.fiscal_period,
                "is_closed": result.is_closed,
            },
            status=status.HTTP_200_OK,
        )


class LedgerIntegrityView(APIView):
    """Run live double-entry integrity checks across the organization's general ledger (§6.2)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("finance:trial_balance:view"),
    ]

    @extend_schema(
        tags=["Finance"],
        responses={200: LedgerIntegrityResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        report = verify_ledger_integrity(context=ctx)
        serializer = LedgerIntegrityResponseSerializer(report)
        return Response(serializer.data, status=status.HTTP_200_OK)
