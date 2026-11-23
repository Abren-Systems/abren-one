import { api, buildQueryString } from "../client";
import type {
  ExpiringBatchAlert,
  ItemCategory,
  ItemDetail,
  ItemSummary,
  PendingGRN,
  ReconciliationReport,
  ReorderAlert,
  StockBalance,
  StockLedgerEntry,
  TransactionDetail,
  WarehouseDetail,
  WarehouseSummary,
} from "@/types/inventory";

// ─── List filter param types ─────────────────────────────────────────────────

export interface ListCategoriesParams {
  limit?: number;
  offset?: number;
}

export interface ListItemsParams {
  category_id?: string;
  search?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

export interface ListWarehousesParams {
  branch_id?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

export interface ListBalancesParams {
  warehouse_id?: string;
  item_id?: string;
  low_stock_only?: boolean;
  limit?: number;
  offset?: number;
}

export interface ListLedgerEntriesParams {
  warehouse_id?: string;
  item_id?: string;
  transaction_id?: string;
  from_date?: string;
  to_date?: string;
  limit?: number;
  offset?: number;
}

export interface ListPendingGrnsParams {
  limit?: number;
  offset?: number;
}

export interface GetAlertsParams {
  warehouse_id?: string;
  days_ahead?: number;
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const inventoryApi = {
  // Categories
  async getCategories(params?: ListCategoriesParams): Promise<ItemCategory[]> {
    return api.get<ItemCategory[]>(`/api/v1/inventory/categories/${buildQueryString(params)}`);
  },

  async createCategory(data: {
    name: string;
    code: string;
    description?: string;
    parent_id?: string | null;
  }): Promise<{ category_id: string }> {
    return api.post("/api/v1/inventory/categories/", data);
  },

  // Items
  async getItems(params?: ListItemsParams): Promise<ItemSummary[]> {
    return api.get<ItemSummary[]>(`/api/v1/inventory/items/${buildQueryString(params)}`);
  },

  async getItemDetail(id: string): Promise<ItemDetail> {
    return api.get<ItemDetail>(`/api/v1/inventory/items/${id}/`);
  },

  async createItem(data: {
    category_id: string;
    item_code: string;
    name: string;
    description?: string;
    unit_of_measure: string;
    item_type: string;
    track_batches: boolean;
    track_expiry: boolean;
    reorder_threshold: string;
    default_unit_cost: string;
  }): Promise<{ item_id: string }> {
    return api.post("/api/v1/inventory/items/", data);
  },

  async createBatch(
    itemId: string,
    data: {
      batch_number: string;
      manufacture_date?: string;
      expiry_date?: string;
    }
  ): Promise<{ batch_id: string }> {
    return api.post(`/api/v1/inventory/items/${itemId}/batches/`, data);
  },

  // Warehouses
  async getWarehouses(params?: ListWarehousesParams): Promise<WarehouseSummary[]> {
    return api.get<WarehouseSummary[]>(`/api/v1/inventory/warehouses/${buildQueryString(params)}`);
  },

  async getWarehouseDetail(id: string): Promise<WarehouseDetail> {
    return api.get<WarehouseDetail>(`/api/v1/inventory/warehouses/${id}/`);
  },

  async createWarehouse(data: {
    name: string;
    code: string;
    warehouse_type: string;
    address?: string;
  }): Promise<{ warehouse_id: string }> {
    return api.post("/api/v1/inventory/warehouses/", data);
  },

  async createLocation(
    warehouseId: string,
    data: {
      name: string;
      code: string;
    }
  ): Promise<{ location_id: string }> {
    return api.post(`/api/v1/inventory/warehouses/${warehouseId}/locations/`, data);
  },

  // Balances & Alerts
  async getBalances(params?: ListBalancesParams): Promise<StockBalance[]> {
    return api.get<StockBalance[]>(`/api/v1/inventory/balances/${buildQueryString(params)}`);
  },

  async getReconciliation(params?: {
    warehouse_id?: string;
    item_id?: string;
  }): Promise<ReconciliationReport> {
    return api.get<ReconciliationReport>(
      `/api/v1/inventory/balances/reconciliation/${buildQueryString(params)}`
    );
  },

  async getAlerts(params?: GetAlertsParams): Promise<{
    reorder_alerts: ReorderAlert[];
    expiring_batches: ExpiringBatchAlert[];
  }> {
    return api.get(`/api/v1/inventory/alerts/${buildQueryString(params)}`);
  },

  // Ledger & Transactions
  async getLedgerEntries(params?: ListLedgerEntriesParams): Promise<StockLedgerEntry[]> {
    return api.get<StockLedgerEntry[]>(`/api/v1/inventory/ledger/${buildQueryString(params)}`);
  },

  async getTransactionDetail(id: string): Promise<TransactionDetail> {
    return api.get<TransactionDetail>(`/api/v1/inventory/transactions/${id}/`);
  },

  // Stock Movements
  async postMovement(type: string, payload: unknown): Promise<{ transaction_id: string }> {
    return api.post(`/api/v1/inventory/transactions/${type}/`, payload);
  },

  // Intake Bridge
  async getPendingGrns(params?: ListPendingGrnsParams): Promise<PendingGRN[]> {
    return api.get<PendingGRN[]>(`/api/v1/inventory/pending-grns/${buildQueryString(params)}`);
  },

  async postGrnIntake(payload: unknown): Promise<{ transaction_id: string }> {
    return api.post("/api/v1/inventory/transactions/receive-purchase/", payload);
  },
};
