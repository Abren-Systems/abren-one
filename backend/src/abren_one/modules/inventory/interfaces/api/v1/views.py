import uuid

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from abren_one.modules.inventory.application.commands.adjust_stock import (
    AdjustmentLineInput,
    AdjustStockInput,
)
from abren_one.modules.inventory.application.commands.adjust_stock import (
    execute as adjust_stock,
)
from abren_one.modules.inventory.application.commands.create_item import (
    CreateItemInput,
)
from abren_one.modules.inventory.application.commands.create_item import (
    execute as create_item,
)
from abren_one.modules.inventory.application.commands.create_item_batch import (
    CreateItemBatchInput,
)
from abren_one.modules.inventory.application.commands.create_item_batch import (
    execute as create_item_batch,
)
from abren_one.modules.inventory.application.commands.create_item_category import (
    CreateItemCategoryInput,
)
from abren_one.modules.inventory.application.commands.create_item_category import (
    execute as create_item_category,
)
from abren_one.modules.inventory.application.commands.create_storage_location import (
    CreateStorageLocationInput,
)
from abren_one.modules.inventory.application.commands.create_storage_location import (
    execute as create_storage_location,
)
from abren_one.modules.inventory.application.commands.create_warehouse import (
    CreateWarehouseInput,
)
from abren_one.modules.inventory.application.commands.create_warehouse import (
    execute as create_warehouse,
)
from abren_one.modules.inventory.application.commands.issue_stock import (
    IssueLineInput,
    IssueStockInput,
)
from abren_one.modules.inventory.application.commands.issue_stock import (
    execute as issue_stock,
)
from abren_one.modules.inventory.application.commands.receive_in_kind_donation import (
    DonationReceiptLineInput,
    ReceiveDonationInput,
)
from abren_one.modules.inventory.application.commands.receive_in_kind_donation import (
    execute as receive_in_kind_donation,
)
from abren_one.modules.inventory.application.commands.receive_opening_stock import (
    OpeningStockLineInput,
    ReceiveOpeningStockInput,
)
from abren_one.modules.inventory.application.commands.receive_opening_stock import (
    execute as receive_opening_stock,
)
from abren_one.modules.inventory.application.commands.receive_purchased_stock import (
    ReceivePurchasedStockInput,
    ReceivePurchasedStockLineInput,
)
from abren_one.modules.inventory.application.commands.receive_purchased_stock import (
    execute as receive_purchased_stock,
)
from abren_one.modules.inventory.application.commands.transfer_stock import (
    TransferLineInput,
    TransferStockInput,
)
from abren_one.modules.inventory.application.commands.transfer_stock import (
    execute as transfer_stock,
)
from abren_one.modules.inventory.application.commands.update_item import (
    UpdateItemInput,
)
from abren_one.modules.inventory.application.commands.update_item import (
    execute as update_item,
)
from abren_one.modules.inventory.application.commands.update_warehouse import (
    UpdateWarehouseInput,
)
from abren_one.modules.inventory.application.commands.update_warehouse import (
    execute as update_warehouse,
)
from abren_one.modules.inventory.application.commands.write_off_stock import (
    WriteOffLineInput,
    WriteOffStockInput,
)
from abren_one.modules.inventory.application.commands.write_off_stock import (
    execute as write_off_stock,
)
from abren_one.modules.inventory.application.queries.get_expiring_batches import (
    execute as get_expiring_batches,
)
from abren_one.modules.inventory.application.queries.get_item import (
    execute as get_item,
)
from abren_one.modules.inventory.application.queries.get_reorder_alerts import (
    execute as get_reorder_alerts,
)
from abren_one.modules.inventory.application.queries.get_stock_balances import (
    execute_paginated as get_stock_balances,
)
from abren_one.modules.inventory.application.queries.get_stock_ledger import (
    execute_paginated as get_stock_ledger,
)
from abren_one.modules.inventory.application.queries.get_transaction_detail import (
    execute as get_transaction_detail,
)
from abren_one.modules.inventory.application.queries.get_warehouse import (
    execute as get_warehouse,
)
from abren_one.modules.inventory.application.queries.list_item_categories import (
    execute_paginated as list_item_categories,
)
from abren_one.modules.inventory.application.queries.list_items import (
    execute_paginated as list_items,
)
from abren_one.modules.inventory.application.queries.list_pending_grns import (
    execute_paginated as list_pending_grns,
)
from abren_one.modules.inventory.application.queries.list_warehouses import (
    execute_paginated as list_warehouses,
)
from abren_one.modules.inventory.application.queries.reconcile_balances import (
    execute as reconcile_balances,
)
from abren_one.modules.inventory.interfaces.api.v1.serializers import (
    AdjustStockRequestSerializer,
    CreateItemBatchRequestSerializer,
    CreateItemCategoryRequestSerializer,
    CreateItemRequestSerializer,
    CreateStorageLocationRequestSerializer,
    CreateWarehouseRequestSerializer,
    ExpiringBatchResponseSerializer,
    IssueStockRequestSerializer,
    ItemCategoryListQuerySerializer,
    ItemDetailResponseSerializer,
    ItemListQuerySerializer,
    PaginatedItemCategoryResponseSerializer,
    PaginatedItemSummaryResponseSerializer,
    PaginatedPendingGRNResponseSerializer,
    PaginatedStockBalanceResponseSerializer,
    PaginatedStockLedgerResponseSerializer,
    PaginatedWarehouseSummaryResponseSerializer,
    PendingGRNListQuerySerializer,
    ReceiveDonationRequestSerializer,
    ReceiveOpeningStockRequestSerializer,
    ReceivePurchasedStockRequestSerializer,
    ReceivePurchasedStockResponseSerializer,
    ReconciliationQuerySerializer,
    ReorderAlertResponseSerializer,
    StockAlertsQuerySerializer,
    StockBalanceListQuerySerializer,
    StockLedgerListQuerySerializer,
    TransactionDetailResponseSerializer,
    TransferStockRequestSerializer,
    UpdateItemRequestSerializer,
    UpdateWarehouseRequestSerializer,
    WarehouseDetailResponseSerializer,
    WarehouseListQuerySerializer,
    WriteOffStockRequestSerializer,
)
from abren_one.platform.authorization.permissions import require_permission
from abren_one.platform.common.context import build_execution_context
from abren_one.platform.common.query_params import parse_query_params
from abren_one.platform.tenancy.permissions import HasOrganizationContext


class ItemCategoryListCreateView(APIView):
    """List and create item categories."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("inventory:items:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("inventory:items:view")(),
        ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[ItemCategoryListQuerySerializer],
        responses={200: PaginatedItemCategoryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(ItemCategoryListQuerySerializer, request)
        categories = list_item_categories(ctx, search=query["search"], limit=query["limit"], offset=query["offset"])
        serializer = PaginatedItemCategoryResponseSerializer(categories)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Inventory"],
        request=CreateItemCategoryRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateItemCategoryResponse",
                fields={
                    "category_id": serializers.UUIDField(),
                    "name": serializers.CharField(),
                    "code": serializers.CharField(),
                    "parent_id": serializers.UUIDField(allow_null=True),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateItemCategoryRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = create_item_category(
            CreateItemCategoryInput(
                context=ctx,
                name=validated["name"],
                code=validated["code"],
                description=validated.get("description", ""),
                parent_id=validated.get("parent_id"),
            )
        )
        return Response(
            {
                "category_id": result.category_id,
                "name": result.name,
                "code": result.code,
                "parent_id": result.parent_id,
            },
            status=status.HTTP_201_CREATED,
        )


class ItemListCreateView(APIView):
    """List and create stock items."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("inventory:items:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("inventory:items:view")(),
        ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[ItemListQuerySerializer],
        responses={200: PaginatedItemSummaryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(ItemListQuerySerializer, request)
        items = list_items(
            context=ctx,
            category_id=query["category_id"],
            item_type=query["item_type"],
            search=query["search"],
            is_active=query["is_active"],
            limit=query["limit"],
            offset=query["offset"],
        )
        serializer = PaginatedItemSummaryResponseSerializer(items)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Inventory"],
        request=CreateItemRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateItemResponse",
                fields={
                    "item_id": serializers.UUIDField(),
                    "item_code": serializers.CharField(),
                    "name": serializers.CharField(),
                    "unit_of_measure": serializers.CharField(),
                    "item_type": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateItemRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = create_item(
            CreateItemInput(
                context=ctx,
                category_id=validated["category_id"],
                item_code=validated["item_code"],
                name=validated["name"],
                description=validated.get("description", ""),
                unit_of_measure=validated.get("unit_of_measure", "each"),
                item_type=validated.get("item_type", "consumable"),
                track_batches=validated.get("track_batches", False),
                track_expiry=validated.get("track_expiry", False),
                reorder_threshold=validated.get("reorder_threshold", 0),
                default_unit_cost=validated.get("default_unit_cost", 0),
            )
        )
        return Response(
            {
                "item_id": result.item_id,
                "item_code": result.item_code,
                "name": result.name,
                "unit_of_measure": result.unit_of_measure,
                "item_type": result.item_type,
            },
            status=status.HTTP_201_CREATED,
        )


class ItemDetailView(APIView):
    """Retrieve and update an individual stock item."""

    def get_permissions(self):
        if self.request.method in ("PUT", "PATCH"):
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("inventory:items:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("inventory:items:view")(),
        ]

    @extend_schema(
        tags=["Inventory"],
        responses={200: ItemDetailResponseSerializer},
    )
    def get(self, request: Request, item_id: uuid.UUID) -> Response:
        ctx = build_execution_context(request)
        item = get_item(ctx, item_id)
        serializer = ItemDetailResponseSerializer(item)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Inventory"],
        request=UpdateItemRequestSerializer,
        responses={
            200: inline_serializer(
                "UpdateItemResponse",
                fields={
                    "item_id": serializers.UUIDField(),
                    "name": serializers.CharField(),
                    "is_active": serializers.BooleanField(),
                },
            )
        },
    )
    def put(self, request: Request, item_id: uuid.UUID) -> Response:
        serializer = UpdateItemRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = update_item(
            UpdateItemInput(
                context=ctx,
                item_id=item_id,
                name=validated.get("name"),
                description=validated.get("description"),
                category_id=validated.get("category_id"),
                unit_of_measure=validated.get("unit_of_measure"),
                item_type=validated.get("item_type"),
                track_batches=validated.get("track_batches"),
                track_expiry=validated.get("track_expiry"),
                reorder_threshold=validated.get("reorder_threshold"),
                default_unit_cost=validated.get("default_unit_cost"),
                is_active=validated.get("is_active"),
            )
        )
        return Response(
            {
                "item_id": result.item_id,
                "name": result.name,
                "is_active": result.is_active,
            },
            status=status.HTTP_200_OK,
        )


class ItemBatchCreateView(APIView):
    """Create a new batch/lot for an item."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:items:manage"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=CreateItemBatchRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateItemBatchResponse",
                fields={
                    "batch_id": serializers.UUIDField(),
                    "item_id": serializers.UUIDField(),
                    "batch_number": serializers.CharField(),
                    "expiry_date": serializers.DateField(allow_null=True),
                },
            )
        },
    )
    def post(self, request: Request, item_id: uuid.UUID) -> Response:
        serializer = CreateItemBatchRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = create_item_batch(
            CreateItemBatchInput(
                context=ctx,
                item_id=item_id,
                batch_number=validated["batch_number"],
                manufacture_date=validated.get("manufacture_date"),
                expiry_date=validated.get("expiry_date"),
            )
        )
        return Response(
            {
                "batch_id": result.batch_id,
                "item_id": result.item_id,
                "batch_number": result.batch_number,
                "expiry_date": result.expiry_date,
            },
            status=status.HTTP_201_CREATED,
        )


class WarehouseListCreateView(APIView):
    """List and create warehouses."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("inventory:warehouses:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("inventory:warehouses:view")(),
        ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[WarehouseListQuerySerializer],
        responses={200: PaginatedWarehouseSummaryResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(WarehouseListQuerySerializer, request)
        warehouses = list_warehouses(
            context=ctx,
            branch_id=query["branch_id"],
            warehouse_type=query["warehouse_type"],
            is_active=query["is_active"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        serializer = PaginatedWarehouseSummaryResponseSerializer(warehouses)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Inventory"],
        request=CreateWarehouseRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateWarehouseResponse",
                fields={
                    "warehouse_id": serializers.UUIDField(),
                    "name": serializers.CharField(),
                    "code": serializers.CharField(),
                    "warehouse_type": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = CreateWarehouseRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = create_warehouse(
            CreateWarehouseInput(
                context=ctx,
                name=validated["name"],
                code=validated["code"],
                warehouse_type=validated.get("warehouse_type", "regional_depot"),
                branch_id=validated.get("branch_id"),
                custodian_id=validated.get("custodian_id"),
                address=validated.get("address", ""),
            )
        )
        return Response(
            {
                "warehouse_id": result.warehouse_id,
                "name": result.name,
                "code": result.code,
                "warehouse_type": result.warehouse_type,
            },
            status=status.HTTP_201_CREATED,
        )


class WarehouseDetailView(APIView):
    """Retrieve and update a warehouse."""

    def get_permissions(self):
        if self.request.method in ("PUT", "PATCH"):
            return [
                IsAuthenticated(),
                HasOrganizationContext(),
                require_permission("inventory:warehouses:manage")(),
            ]
        return [
            IsAuthenticated(),
            HasOrganizationContext(),
            require_permission("inventory:warehouses:view")(),
        ]

    @extend_schema(
        tags=["Inventory"],
        responses={200: WarehouseDetailResponseSerializer},
    )
    def get(self, request: Request, warehouse_id: uuid.UUID) -> Response:
        ctx = build_execution_context(request)
        wh = get_warehouse(ctx, warehouse_id)
        serializer = WarehouseDetailResponseSerializer(wh)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Inventory"],
        request=UpdateWarehouseRequestSerializer,
        responses={
            200: inline_serializer(
                "UpdateWarehouseResponse",
                fields={
                    "warehouse_id": serializers.UUIDField(),
                    "name": serializers.CharField(),
                    "code": serializers.CharField(),
                    "is_active": serializers.BooleanField(),
                },
            )
        },
    )
    def put(self, request: Request, warehouse_id: uuid.UUID) -> Response:
        serializer = UpdateWarehouseRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = update_warehouse(
            UpdateWarehouseInput(
                context=ctx,
                warehouse_id=warehouse_id,
                name=validated.get("name"),
                warehouse_type=validated.get("warehouse_type"),
                branch_id=validated.get("branch_id"),
                custodian_id=validated.get("custodian_id"),
                address=validated.get("address"),
                is_active=validated.get("is_active"),
            )
        )
        return Response(
            {
                "warehouse_id": result.warehouse_id,
                "name": result.name,
                "code": result.code,
                "is_active": result.is_active,
            },
            status=status.HTTP_200_OK,
        )


class StorageLocationCreateView(APIView):
    """Create a storage location/bin inside a warehouse."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:warehouses:manage"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=CreateStorageLocationRequestSerializer,
        responses={
            201: inline_serializer(
                "CreateStorageLocationResponse",
                fields={
                    "location_id": serializers.UUIDField(),
                    "warehouse_id": serializers.UUIDField(),
                    "name": serializers.CharField(),
                    "code": serializers.CharField(),
                    "is_active": serializers.BooleanField(),
                },
            )
        },
    )
    def post(self, request: Request, warehouse_id: uuid.UUID) -> Response:
        serializer = CreateStorageLocationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        ctx = build_execution_context(request)
        result = create_storage_location(
            CreateStorageLocationInput(
                context=ctx,
                warehouse_id=warehouse_id,
                name=validated["name"],
                code=validated["code"],
            )
        )
        return Response(
            {
                "location_id": result.location_id,
                "warehouse_id": result.warehouse_id,
                "name": result.name,
                "code": result.code,
                "is_active": result.is_active,
            },
            status=status.HTTP_201_CREATED,
        )


# ── Stock Operations & Queries Views ──────────────────────────────────────────


class StockBalanceListView(APIView):
    """List operational stock balances."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:view"),
    ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[StockBalanceListQuerySerializer],
        responses={200: PaginatedStockBalanceResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(StockBalanceListQuerySerializer, request)
        balances = get_stock_balances(
            context=ctx,
            warehouse_id=query["warehouse_id"],
            item_id=query["item_id"],
            low_stock_only=query["low_stock_only"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        serializer = PaginatedStockBalanceResponseSerializer(balances)
        return Response(serializer.data, status=status.HTTP_200_OK)


class StockLedgerListView(APIView):
    """Retrieve immutable chronological stock movements."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:view"),
    ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[StockLedgerListQuerySerializer],
        responses={200: PaginatedStockLedgerResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(StockLedgerListQuerySerializer, request)
        entries = get_stock_ledger(
            context=ctx,
            warehouse_id=query["warehouse_id"],
            item_id=query["item_id"],
            transaction_id=query["transaction_id"],
            transaction_type=query["transaction_type"],
            from_date=query["from_date"],
            to_date=query["to_date"],
            search=query["search"],
            limit=query["limit"],
            offset=query["offset"],
        )
        serializer = PaginatedStockLedgerResponseSerializer(entries)
        return Response(serializer.data, status=status.HTTP_200_OK)


class StockTransactionDetailView(APIView):
    """Retrieve full details of a stock transaction."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:view"),
    ]

    @extend_schema(
        tags=["Inventory"],
        responses={200: TransactionDetailResponseSerializer},
    )
    def get(self, request: Request, pk: uuid.UUID) -> Response:
        ctx = build_execution_context(request)
        detail = get_transaction_detail(ctx, pk)
        serializer = TransactionDetailResponseSerializer(detail)
        return Response(serializer.data, status=status.HTTP_200_OK)


class ReceiveOpeningStockView(APIView):
    """Record baseline opening stock inventory into a warehouse."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:receive"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=ReceiveOpeningStockRequestSerializer,
        responses={
            201: inline_serializer(
                "ReceiveOpeningStockResponse",
                fields={
                    "transaction_id": serializers.UUIDField(),
                    "transaction_number": serializers.CharField(),
                    "total_lines": serializers.IntegerField(),
                    "total_quantity": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = ReceiveOpeningStockRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        val = serializer.validated_data

        ctx = build_execution_context(request)
        lines = [
            OpeningStockLineInput(
                item_id=line["item_id"],
                quantity=line["quantity"],
                unit_cost=line.get("unit_cost", 0),
                location_id=line.get("location_id"),
                batch_id=line.get("batch_id"),
            )
            for line in val["lines"]
        ]

        result = receive_opening_stock(
            ReceiveOpeningStockInput(
                context=ctx,
                warehouse_id=val["warehouse_id"],
                transaction_date=val["transaction_date"],
                reference_document=val.get("reference_document", ""),
                notes=val.get("notes", ""),
                lines=lines,
            )
        )
        return Response(
            {
                "transaction_id": result.transaction_id,
                "transaction_number": result.transaction_number,
                "total_lines": result.total_lines,
                "total_quantity": result.total_quantity,
            },
            status=status.HTTP_201_CREATED,
        )


class ReceiveDonationView(APIView):
    """Record in-kind donation stock receipt."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:receive"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=ReceiveDonationRequestSerializer,
        responses={
            201: inline_serializer(
                "ReceiveDonationResponse",
                fields={
                    "transaction_id": serializers.UUIDField(),
                    "transaction_number": serializers.CharField(),
                    "donor_name": serializers.CharField(),
                    "total_lines": serializers.IntegerField(),
                    "total_quantity": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = ReceiveDonationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        val = serializer.validated_data

        ctx = build_execution_context(request)
        lines = [
            DonationReceiptLineInput(
                item_id=line["item_id"],
                quantity=line["quantity"],
                unit_cost=line.get("unit_cost", 0),
                location_id=line.get("location_id"),
                batch_id=line.get("batch_id"),
            )
            for line in val["lines"]
        ]

        result = receive_in_kind_donation(
            ReceiveDonationInput(
                context=ctx,
                warehouse_id=val["warehouse_id"],
                donor_name=val["donor_name"],
                transaction_date=val["transaction_date"],
                reference_document=val.get("reference_document", ""),
                notes=val.get("notes", ""),
                lines=lines,
            )
        )
        return Response(
            {
                "transaction_id": result.transaction_id,
                "transaction_number": result.transaction_number,
                "donor_name": result.donor_name,
                "total_lines": result.total_lines,
                "total_quantity": result.total_quantity,
            },
            status=status.HTTP_201_CREATED,
        )


class TransferStockView(APIView):
    """Execute immediate inter-warehouse stock transfer."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:transfer"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=TransferStockRequestSerializer,
        responses={
            201: inline_serializer(
                "TransferStockResponse",
                fields={
                    "transaction_id": serializers.UUIDField(),
                    "transaction_number": serializers.CharField(),
                    "total_lines": serializers.IntegerField(),
                    "total_quantity_transferred": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = TransferStockRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        val = serializer.validated_data

        ctx = build_execution_context(request)
        lines = [
            TransferLineInput(
                item_id=line["item_id"],
                quantity=line["quantity"],
                source_location_id=line.get("source_location_id"),
                destination_location_id=line.get("destination_location_id"),
                batch_id=line.get("batch_id"),
            )
            for line in val["lines"]
        ]

        result = transfer_stock(
            TransferStockInput(
                context=ctx,
                source_warehouse_id=val["source_warehouse_id"],
                destination_warehouse_id=val["destination_warehouse_id"],
                transaction_date=val["transaction_date"],
                reference_document=val.get("reference_document", ""),
                notes=val.get("notes", ""),
                lines=lines,
            )
        )
        return Response(
            {
                "transaction_id": result.transaction_id,
                "transaction_number": result.transaction_number,
                "total_lines": result.total_lines,
                "total_quantity_transferred": result.total_quantity_transferred,
            },
            status=status.HTTP_201_CREATED,
        )


class IssueStockView(APIView):
    """Issue inventory for general supplies or program delivery."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:issue"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=IssueStockRequestSerializer,
        responses={
            201: inline_serializer(
                "IssueStockResponse",
                fields={
                    "transaction_id": serializers.UUIDField(),
                    "transaction_number": serializers.CharField(),
                    "transaction_type": serializers.CharField(),
                    "total_lines": serializers.IntegerField(),
                    "total_quantity_issued": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = IssueStockRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        val = serializer.validated_data

        ctx = build_execution_context(request)
        lines = [
            IssueLineInput(
                item_id=line["item_id"],
                quantity=line["quantity"],
                location_id=line.get("location_id"),
                batch_id=line.get("batch_id"),
                program_id=line.get("program_id"),
                activity_id=line.get("activity_id"),
            )
            for line in val["lines"]
        ]

        result = issue_stock(
            IssueStockInput(
                context=ctx,
                warehouse_id=val["warehouse_id"],
                transaction_date=val["transaction_date"],
                is_program_issue=val.get("is_program_issue", False),
                recipient_name=val.get("recipient_name", ""),
                reference_document=val.get("reference_document", ""),
                notes=val.get("notes", ""),
                lines=lines,
            )
        )
        return Response(
            {
                "transaction_id": result.transaction_id,
                "transaction_number": result.transaction_number,
                "transaction_type": result.transaction_type,
                "total_lines": result.total_lines,
                "total_quantity_issued": result.total_quantity_issued,
            },
            status=status.HTTP_201_CREATED,
        )


class AdjustStockView(APIView):
    """Reconcile physical cycle count discrepancies (Owner/Admin only)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:adjust"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=AdjustStockRequestSerializer,
        responses={
            201: inline_serializer(
                "AdjustStockResponse",
                fields={
                    "transaction_id": serializers.UUIDField(),
                    "transaction_number": serializers.CharField(),
                    "lines_adjusted": serializers.IntegerField(),
                    "net_quantity_delta": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = AdjustStockRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        val = serializer.validated_data

        ctx = build_execution_context(request)
        lines = [
            AdjustmentLineInput(
                item_id=line["item_id"],
                actual_quantity_counted=line["actual_quantity_counted"],
                location_id=line.get("location_id"),
                batch_id=line.get("batch_id"),
                reason=line.get("reason", ""),
            )
            for line in val["lines"]
        ]

        result = adjust_stock(
            AdjustStockInput(
                context=ctx,
                warehouse_id=val["warehouse_id"],
                transaction_date=val["transaction_date"],
                justification=val["justification"],
                reference_document=val.get("reference_document", ""),
                lines=lines,
            )
        )
        return Response(
            {
                "transaction_id": result.transaction_id,
                "transaction_number": result.transaction_number,
                "lines_adjusted": result.lines_adjusted,
                "net_quantity_delta": result.net_quantity_delta,
            },
            status=status.HTTP_201_CREATED,
        )


class WriteOffStockView(APIView):
    """Authorize disposal/write-off of damaged or expired stock (Owner/Admin only)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:adjust"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=WriteOffStockRequestSerializer,
        responses={
            201: inline_serializer(
                "WriteOffStockResponse",
                fields={
                    "transaction_id": serializers.UUIDField(),
                    "transaction_number": serializers.CharField(),
                    "approval_reference": serializers.CharField(),
                    "total_lines": serializers.IntegerField(),
                    "total_quantity_written_off": serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = WriteOffStockRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        val = serializer.validated_data

        ctx = build_execution_context(request)
        lines = [
            WriteOffLineInput(
                item_id=line["item_id"],
                quantity=line["quantity"],
                reason=line["reason"],
                location_id=line.get("location_id"),
                batch_id=line.get("batch_id"),
            )
            for line in val["lines"]
        ]

        result = write_off_stock(
            WriteOffStockInput(
                context=ctx,
                warehouse_id=val["warehouse_id"],
                transaction_date=val["transaction_date"],
                approval_reference=val["approval_reference"],
                justification=val["justification"],
                lines=lines,
            )
        )
        return Response(
            {
                "transaction_id": result.transaction_id,
                "transaction_number": result.transaction_number,
                "approval_reference": result.approval_reference,
                "total_lines": result.total_lines,
                "total_quantity_written_off": result.total_quantity_written_off,
            },
            status=status.HTTP_201_CREATED,
        )


class StockAlertsView(APIView):
    """Retrieve operational stock alerts (low stock & expiring batches)."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:view"),
    ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[StockAlertsQuerySerializer],
        responses={
            200: inline_serializer(
                "StockAlertsResponse",
                fields={
                    "reorder_alerts": ReorderAlertResponseSerializer(many=True),
                    "expiring_batches": ExpiringBatchResponseSerializer(many=True),
                },
            )
        },
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(StockAlertsQuerySerializer, request)

        reorder_alerts = get_reorder_alerts(ctx, warehouse_id=query["warehouse_id"])
        expiring_batches = get_expiring_batches(
            ctx,
            days_ahead=query["days_ahead"],
            warehouse_id=query["warehouse_id"],
        )

        return Response(
            {
                "reorder_alerts": ReorderAlertResponseSerializer(reorder_alerts, many=True).data,
                "expiring_batches": ExpiringBatchResponseSerializer(expiring_batches, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class ReconciliationView(APIView):
    """Audit materialized stock balance projections against the immutable ledger."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:view"),
    ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[ReconciliationQuerySerializer],
        responses={
            200: inline_serializer(
                "ReconciliationResponse",
                fields={
                    "total_balances_checked": serializers.IntegerField(),
                    "discrepancies_count": serializers.IntegerField(),
                    "is_healthy": serializers.BooleanField(),
                    "discrepancies": inline_serializer(
                        "ReconciliationDiscrepancy",
                        fields={
                            "warehouse_id": serializers.UUIDField(),
                            "warehouse_name": serializers.CharField(),
                            "item_id": serializers.UUIDField(),
                            "item_name": serializers.CharField(),
                            "location_id": serializers.UUIDField(allow_null=True),
                            "batch_id": serializers.UUIDField(allow_null=True),
                            "materialized_quantity": serializers.CharField(),
                            "ledger_sum_quantity": serializers.CharField(),
                            "difference": serializers.CharField(),
                        },
                        many=True,
                    ),
                },
            )
        },
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(ReconciliationQuerySerializer, request)
        report = reconcile_balances(
            ctx,
            warehouse_id=query["warehouse_id"],
            item_id=query["item_id"],
        )
        return Response(
            {
                "total_balances_checked": report.total_balances_checked,
                "discrepancies_count": report.discrepancies_count,
                "is_healthy": report.is_healthy,
                "discrepancies": [
                    {
                        "warehouse_id": str(d.warehouse_id),
                        "warehouse_name": d.warehouse_name,
                        "item_id": str(d.item_id),
                        "item_name": d.item_name,
                        "location_id": str(d.location_id) if d.location_id else None,
                        "batch_id": str(d.batch_id) if d.batch_id else None,
                        "materialized_quantity": str(d.materialized_quantity),
                        "ledger_sum_quantity": str(d.ledger_sum_quantity),
                        "difference": str(d.difference),
                    }
                    for d in report.discrepancies
                ],
            },
            status=status.HTTP_200_OK,
        )


class ReceivePurchasedStockView(APIView):
    """Receive inspected and accepted items from a procurement goods receipt into a warehouse."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:receive"),
    ]

    @extend_schema(
        tags=["Inventory"],
        request=ReceivePurchasedStockRequestSerializer,
        responses={201: ReceivePurchasedStockResponseSerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = ReceivePurchasedStockRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        ctx = build_execution_context(request)
        vdata = serializer.validated_data

        lines = [
            ReceivePurchasedStockLineInput(
                po_item_id=line["po_item_id"],
                item_id=line["item_id"],
                quantity=line["quantity"],
                unit_cost=line.get("unit_cost"),
                location_id=line.get("location_id"),
                batch_id=line.get("batch_id"),
                batch_number=line.get("batch_number", ""),
                expiry_date=line.get("expiry_date"),
            )
            for line in vdata["lines"]
        ]

        input_data = ReceivePurchasedStockInput(
            context=ctx,
            warehouse_id=vdata["warehouse_id"],
            goods_receipt_id=vdata["goods_receipt_id"],
            transaction_date=vdata["transaction_date"],
            lines=lines,
            reference_document=vdata.get("reference_document", ""),
            notes=vdata.get("notes", ""),
        )

        result = receive_purchased_stock(input_data)

        return Response(
            ReceivePurchasedStockResponseSerializer(result).data,
            status=status.HTTP_201_CREATED,
        )


class PendingGRNsListView(APIView):
    """List procurement goods receipts that have accepted items available for inventory intake."""

    permission_classes = [
        IsAuthenticated,
        HasOrganizationContext,
        require_permission("inventory:stock:view"),
    ]

    @extend_schema(
        tags=["Inventory"],
        parameters=[PendingGRNListQuerySerializer],
        responses={200: PaginatedPendingGRNResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        ctx = build_execution_context(request)
        query = parse_query_params(PendingGRNListQuerySerializer, request)
        pending = list_pending_grns(ctx, search=query["search"], limit=query["limit"], offset=query["offset"])
        return Response(
            PaginatedPendingGRNResponseSerializer(pending).data,
            status=status.HTTP_200_OK,
        )
