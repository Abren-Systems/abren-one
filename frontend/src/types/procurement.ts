import type { ApiSchema, WithNumericFields } from "./api";

export type VendorSummary = ApiSchema<"VendorSummaryResponse">;

export type VendorDetail = ApiSchema<"VendorDetailResponse">;

export type Vendor = VendorSummary & Partial<VendorDetail>;

export type CreateVendorPayload = ApiSchema<"CreateVendorRequestRequest">;

export type UpdateVendorPayload = ApiSchema<"UpdateVendorRequestRequest">;

export type RequisitionItem = WithNumericFields<
  ApiSchema<"RequisitionItemDetail">,
  "quantity" | "estimated_unit_price" | "line_total" | "allocated_quantity" | "outstanding_quantity"
>;

export type RequisitionItemPayload = WithNumericFields<
  ApiSchema<"CreateRequisitionItemRequest">,
  "quantity" | "estimated_unit_price"
>;

export type CreateRequisitionPayload = Omit<
  ApiSchema<"CreateRequisitionRequestRequest">,
  "items"
> & {
  items?: RequisitionItemPayload[];
};

export type UpdateDraftRequisitionItemPayload = RequisitionItemPayload;

export type UpdateDraftRequisitionPayload = Omit<
  ApiSchema<"UpdateDraftRequisitionRequestRequest">,
  "items"
> & {
  items?: RequisitionItemPayload[];
};

export type PurchaseOrderItemPayload = WithNumericFields<
  ApiSchema<"CreatePurchaseOrderItemRequest">,
  "quantity" | "unit_price"
>;

export type CreatePurchaseOrderPayload = Omit<
  ApiSchema<"CreatePurchaseOrderRequestRequest">,
  "items"
> & {
  items?: PurchaseOrderItemPayload[];
};

export type UpdateDraftPurchaseOrderItemPayload = PurchaseOrderItemPayload;

export type UpdateDraftPurchaseOrderPayload = Omit<
  ApiSchema<"UpdateDraftPurchaseOrderRequestRequest">,
  "items"
> & {
  items?: PurchaseOrderItemPayload[];
};

export type RecordGoodsReceiptItemPayload = WithNumericFields<
  ApiSchema<"RecordReceiptItemRequest">,
  "quantity_received"
>;

export type RecordGoodsReceiptPayload = Omit<
  ApiSchema<"RecordGoodsReceiptRequestRequest">,
  "items"
> & {
  items?: RecordGoodsReceiptItemPayload[];
};

export type InspectReceiptItemPayload = WithNumericFields<
  ApiSchema<"InspectReceiptItemRequest">,
  "quantity_accepted" | "quantity_rejected"
>;

export type InspectGoodsReceiptPayload = {
  inspections: InspectReceiptItemPayload[];
};

export type RequisitionSummary = ApiSchema<"RequisitionSummaryResponse">;

export type RequisitionDetail = ApiSchema<"RequisitionDetailResponse">;

export type PurchaseRequisition = WithNumericFields<
  RequisitionSummary & Partial<Omit<RequisitionDetail, "items">>,
  "total_estimated_cost"
> & {
  items?: RequisitionItem[];
};

export type RequisitionFulfillmentItem = WithNumericFields<
  ApiSchema<"RequisitionFulfillmentItem">,
  "quantity_requested" | "quantity_ordered" | "quantity_accepted" | "quantity_outstanding_order" | "quantity_outstanding_delivery"
>;

export type RequisitionFulfillment = Omit<ApiSchema<"RequisitionFulfillmentResponse">, "items"> & {
  items: RequisitionFulfillmentItem[];
};

export type PurchaseOrderItem = WithNumericFields<
  ApiSchema<"PurchaseOrderItemDetail">,
  "quantity" | "unit_price" | "line_total" | "quantity_received" | "quantity_accepted" | "quantity_outstanding"
>;

export type PurchaseOrderSummary = ApiSchema<"PurchaseOrderSummaryResponse">;

export type PurchaseOrderDetail = ApiSchema<"PurchaseOrderDetailResponse">;

export type PurchaseOrder = WithNumericFields<
  PurchaseOrderSummary & Partial<Omit<PurchaseOrderDetail, "items">>,
  "total_amount"
> & {
  items?: PurchaseOrderItem[];
};

export type OrderDeliveryItem = WithNumericFields<
  ApiSchema<"OrderDeliveryItem">,
  "quantity_ordered" | "unit_price" | "quantity_received" | "quantity_accepted" | "quantity_rejected" | "quantity_outstanding"
>;

export type OrderDeliveryPosition = Omit<ApiSchema<"OrderDeliveryPositionResponse">, "items"> & {
  items: OrderDeliveryItem[];
};

export type GoodsReceiptItem = WithNumericFields<
  ApiSchema<"GoodsReceiptItemDetail">,
  "quantity_received" | "quantity_accepted" | "quantity_rejected"
>;

export type GoodsReceiptSummary = ApiSchema<"GoodsReceiptSummaryResponse">;

export type GoodsReceiptDetail = ApiSchema<"GoodsReceiptDetailResponse">;

export type GoodsReceiptNote = GoodsReceiptSummary &
  Partial<Omit<GoodsReceiptDetail, "items">> & {
    items?: GoodsReceiptItem[];
  };
