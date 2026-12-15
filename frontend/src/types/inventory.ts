import type { ApiSchema, WithNumericFields } from "./api";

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

export type ReceiveOpeningStockPayload = Omit<
  ApiSchema<"ReceiveOpeningStockRequestRequest">,
  "lines"
> & {
  lines: WithNumericFields<ApiSchema<"ReceiveOpeningStockLineRequest">, "quantity" | "unit_cost">[];
};

export type ReceiveDonationPayload = Omit<
  ApiSchema<"ReceiveDonationRequestRequest">,
  "lines"
> & {
  lines: WithNumericFields<ApiSchema<"ReceiveDonationLineRequest">, "quantity" | "unit_cost">[];
};

export type TransferStockPayload = Omit<ApiSchema<"TransferStockRequestRequest">, "lines"> & {
  lines: WithNumericFields<ApiSchema<"TransferLineRequest">, "quantity">[];
};

export type IssueStockPayload = Omit<ApiSchema<"IssueStockRequestRequest">, "lines"> & {
  lines: WithNumericFields<ApiSchema<"IssueLineRequest">, "quantity">[];
};

export type AdjustStockPayload = Omit<ApiSchema<"AdjustStockRequestRequest">, "lines"> & {
  lines: WithNumericFields<ApiSchema<"AdjustmentLineRequest">, "actual_quantity_counted">[];
};

export type WriteOffStockPayload = Omit<ApiSchema<"WriteOffStockRequestRequest">, "lines"> & {
  lines: WithNumericFields<ApiSchema<"WriteOffLineRequest">, "quantity">[];
};

export type StockMovementEndpoint =
  | "receipt-opening"
  | "receipt-donation"
  | "transfer"
  | "issue"
  | "adjust"
  | "write-off";

export type StockMovementData =
  | ReceiveOpeningStockPayload
  | ReceiveDonationPayload
  | TransferStockPayload
  | IssueStockPayload
  | AdjustStockPayload
  | WriteOffStockPayload;

export type StockMovementSubmission =
  | { endpoint: "receipt-opening"; data: ReceiveOpeningStockPayload }
  | { endpoint: "receipt-donation"; data: ReceiveDonationPayload }
  | { endpoint: "transfer"; data: TransferStockPayload }
  | { endpoint: "issue"; data: IssueStockPayload }
  | { endpoint: "adjust"; data: AdjustStockPayload }
  | { endpoint: "write-off"; data: WriteOffStockPayload };
