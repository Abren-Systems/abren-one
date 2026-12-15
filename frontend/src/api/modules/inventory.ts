import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  ItemCategory,
  ItemDetail,
  ItemSummary,
  PendingGRN,
  ReceivePurchasedStockPayload,
  ReconciliationReport,
  StockBalance,
  StockLedgerEntry,
  StockMovementData,
  StockMovementEndpoint,
  TransactionDetail,
  UpdateItemPayload,
  UpdateWarehousePayload,
  WarehouseDetail,
  WarehouseSummary,
} from "@/types/inventory";

// ─── List filter param types ─────────────────────────────────────────────────

export type ListCategoriesParams = ApiQuery<"v1_inventory_categories_list">;

export type ListItemsParams = ApiQuery<"v1_inventory_items_list">;

export type ListWarehousesParams = ApiQuery<"v1_inventory_warehouses_list">;

export type ListBalancesParams = ApiQuery<"v1_inventory_balances_list">;

export type ListLedgerEntriesParams = ApiQuery<"v1_inventory_ledger_list">;

export type ListPendingGrnsParams = ApiQuery<"v1_inventory_pending_grns_list">;

export type GetAlertsParams = ApiQuery<"v1_inventory_alerts_retrieve">;

// ─── API ─────────────────────────────────────────────────────────────────────

export const inventoryApi = {
  // Categories
  async getCategories(params?: ListCategoriesParams): Promise<PaginatedResponse<ItemCategory>> {
    return api.get<PaginatedResponse<ItemCategory>>(
      `/api/v1/inventory/categories/${buildQueryString(params)}`
    );
  },

  async createCategory(
    data: ApiSchema<"CreateItemCategoryRequestRequest">
  ): Promise<ApiSchema<"CreateItemCategoryResponse">> {
    return api.post<ApiSchema<"CreateItemCategoryResponse">>("/api/v1/inventory/categories/", data);
  },

  // Items
  async getItems(params?: ListItemsParams): Promise<PaginatedResponse<ItemSummary>> {
    return api.get<PaginatedResponse<ItemSummary>>(
      `/api/v1/inventory/items/${buildQueryString(params)}`
    );
  },

  async getItemDetail(id: string): Promise<ItemDetail> {
    return api.get<ItemDetail>(`/api/v1/inventory/items/${id}/`);
  },

  async createItem(
    data: Omit<ApiSchema<"CreateItemRequestRequest">, "item_type"> & {
      item_type: string;
    }
  ): Promise<ApiSchema<"CreateItemResponse">> {
    return api.post<ApiSchema<"CreateItemResponse">>("/api/v1/inventory/items/", data);
  },

  async updateItem(
    itemId: string,
    data: Omit<UpdateItemPayload, "item_type"> & {
      item_type?: string;
    }
  ): Promise<ApiSchema<"UpdateItemResponse">> {
    return api.put<ApiSchema<"UpdateItemResponse">>(`/api/v1/inventory/items/${itemId}/`, data);
  },

  async createBatch(
    itemId: string,
    data: ApiSchema<"CreateItemBatchRequestRequest">
  ): Promise<ApiSchema<"CreateItemBatchResponse">> {
    return api.post<ApiSchema<"CreateItemBatchResponse">>(
      `/api/v1/inventory/items/${itemId}/batches/`,
      data
    );
  },

  // Warehouses
  async getWarehouses(params?: ListWarehousesParams): Promise<PaginatedResponse<WarehouseSummary>> {
    return api.get<PaginatedResponse<WarehouseSummary>>(
      `/api/v1/inventory/warehouses/${buildQueryString(params)}`
    );
  },

  async getWarehouseDetail(id: string): Promise<WarehouseDetail> {
    return api.get<WarehouseDetail>(`/api/v1/inventory/warehouses/${id}/`);
  },

  async createWarehouse(
    data: Omit<ApiSchema<"CreateWarehouseRequestRequest">, "warehouse_type"> & {
      warehouse_type: string;
    }
  ): Promise<ApiSchema<"CreateWarehouseResponse">> {
    return api.post<ApiSchema<"CreateWarehouseResponse">>("/api/v1/inventory/warehouses/", data);
  },

  async updateWarehouse(
    warehouseId: string,
    data: Omit<UpdateWarehousePayload, "warehouse_type"> & {
      warehouse_type?: string;
    }
  ): Promise<ApiSchema<"UpdateWarehouseResponse">> {
    return api.put<ApiSchema<"UpdateWarehouseResponse">>(
      `/api/v1/inventory/warehouses/${warehouseId}/`,
      data
    );
  },

  async createLocation(
    warehouseId: string,
    data: ApiSchema<"CreateStorageLocationRequestRequest">
  ): Promise<ApiSchema<"CreateStorageLocationResponse">> {
    return api.post<ApiSchema<"CreateStorageLocationResponse">>(
      `/api/v1/inventory/warehouses/${warehouseId}/locations/`,
      data
    );
  },

  // Balances & Alerts
  async getBalances(params?: ListBalancesParams): Promise<PaginatedResponse<StockBalance>> {
    return api.get<PaginatedResponse<StockBalance>>(
      `/api/v1/inventory/balances/${buildQueryString(params)}`
    );
  },

  async getReconciliation(
    params?: ApiQuery<"v1_inventory_balances_reconciliation_retrieve">
  ): Promise<ReconciliationReport> {
    return api.get<ReconciliationReport>(
      `/api/v1/inventory/balances/reconciliation/${buildQueryString(params)}`
    );
  },

  async getAlerts(params?: GetAlertsParams): Promise<ApiSchema<"StockAlertsResponse">> {
    return api.get<ApiSchema<"StockAlertsResponse">>(`/api/v1/inventory/alerts/${buildQueryString(params)}`);
  },

  // Ledger & Transactions
  async getLedgerEntries(
    params?: ListLedgerEntriesParams
  ): Promise<PaginatedResponse<StockLedgerEntry>> {
    return api.get<PaginatedResponse<StockLedgerEntry>>(
      `/api/v1/inventory/ledger/${buildQueryString(params)}`
    );
  },

  async getTransactionDetail(id: string): Promise<TransactionDetail> {
    return api.get<TransactionDetail>(`/api/v1/inventory/transactions/${id}/`);
  },

  // Stock Movements
  async postMovement(
    type: StockMovementEndpoint,
    payload: StockMovementData
  ): Promise<{ transaction_id: string }> {
    return api.post(`/api/v1/inventory/transactions/${type}/`, payload);
  },

  // Intake Bridge
  async getPendingGrns(params?: ListPendingGrnsParams): Promise<PaginatedResponse<PendingGRN>> {
    return api.get<PaginatedResponse<PendingGRN>>(
      `/api/v1/inventory/pending-grns/${buildQueryString(params)}`
    );
  },

  async postGrnIntake(
    payload: ReceivePurchasedStockPayload
  ): Promise<ApiSchema<"ReceivePurchasedStockResponse">> {
    return api.post<ApiSchema<"ReceivePurchasedStockResponse">>(
      "/api/v1/inventory/transactions/receive-purchase/",
      payload
    );
  },
};
