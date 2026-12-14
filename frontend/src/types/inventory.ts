import type { ApiSchema } from "./api";

export type ItemCategory = ApiSchema<"ItemCategoryResponse">;

export type ItemBatch = ApiSchema<"BatchSummaryResponse">;

export type ItemSummary = ApiSchema<"ItemSummaryResponse">;

export type ItemDetail = ApiSchema<"ItemDetailResponse">;

export type UpdateItemPayload = ApiSchema<"UpdateItemRequestRequest">;

export type StorageLocation = ApiSchema<"LocationResponse">;

export type WarehouseSummary = ApiSchema<"WarehouseSummaryResponse">;

export type WarehouseDetail = ApiSchema<"WarehouseDetailResponse">;

export type UpdateWarehousePayload = ApiSchema<"UpdateWarehouseRequestRequest">;

export type StockBalance = ApiSchema<"StockBalanceResponse">;

export type StockLedgerEntry = ApiSchema<"StockLedgerResponse">;

export type TransactionEntryLine = ApiSchema<"TransactionEntryLineResponse">;

export type TransactionDetail = ApiSchema<"TransactionDetailResponse">;

export type ReorderAlert = ApiSchema<"ReorderAlertResponse">;

export type ExpiringBatchAlert = ApiSchema<"ExpiringBatchResponse">;

export type BalanceDiscrepancy = ApiSchema<"ReconciliationDiscrepancy">;

export type ReconciliationReport = ApiSchema<"ReconciliationResponse">;

export type PendingGRNItem = ApiSchema<"PendingGRNItemResponse">;

export type PendingGRN = ApiSchema<"PendingGRNResponse">;

export type ReceivePurchasedStockLinePayload = ApiSchema<"ReceivePurchasedStockLineRequest">;

export type ReceivePurchasedStockPayload = ApiSchema<"ReceivePurchasedStockRequestRequest">;
