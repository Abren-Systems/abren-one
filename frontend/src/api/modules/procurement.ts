import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  CreatePurchaseOrderPayload,
  CreateRequisitionPayload,
  CreateVendorPayload,
  GoodsReceiptNote,
  InspectGoodsReceiptPayload,
  OrderDeliveryPosition,
  PurchaseOrder,
  PurchaseRequisition,
  RecordGoodsReceiptPayload,
  RequisitionFulfillment,
  UpdateDraftPurchaseOrderPayload,
  UpdateDraftRequisitionPayload,
  UpdateVendorPayload,
  Vendor,
  VendorDetail,
} from "@/types/procurement";

// ─── List filter param types ─────────────────────────────────────────────────

export type ListVendorsParams = ApiQuery<"v1_procurement_vendors_list">;

export type ListRequisitionsParams = ApiQuery<"v1_procurement_requisitions_list">;

export type ListOrdersParams = ApiQuery<"v1_procurement_orders_list">;

export type ListGoodsReceiptsParams = ApiQuery<"v1_procurement_receipts_list">;

// ─── API ─────────────────────────────────────────────────────────────────────

export const procurementApi = {
  // Vendors
  async getVendors(params?: ListVendorsParams): Promise<PaginatedResponse<Vendor>> {
    return api.get<PaginatedResponse<Vendor>>(
      `/api/v1/procurement/vendors/${buildQueryString(params)}`
    );
  },

  async getVendor(vendorId: string): Promise<VendorDetail> {
    return api.get<VendorDetail>(`/api/v1/procurement/vendors/${vendorId}/`);
  },

  async createVendor(data: CreateVendorPayload): Promise<ApiSchema<"CreateVendorResponse">> {
    return api.post<ApiSchema<"CreateVendorResponse">>("/api/v1/procurement/vendors/", data);
  },

  async updateVendor(
    vendorId: string,
    data: UpdateVendorPayload
  ): Promise<ApiSchema<"UpdateVendorResponse">> {
    return api.put<ApiSchema<"UpdateVendorResponse">>(
      `/api/v1/procurement/vendors/${vendorId}/`,
      data
    );
  },

  async deactivateVendor(
    vendorId: string,
    reason = "Deactivated by administrator"
  ): Promise<ApiSchema<"DeactivateVendorResponse">> {
    const body: ApiSchema<"DeactivateVendorRequestRequest"> = { reason };
    return api.post<ApiSchema<"DeactivateVendorResponse">>(
      `/api/v1/procurement/vendors/${vendorId}/deactivate/`,
      body
    );
  },

  // Requisitions
  async getRequisitions(
    params?: ListRequisitionsParams
  ): Promise<PaginatedResponse<PurchaseRequisition>> {
    return api.get<PaginatedResponse<PurchaseRequisition>>(
      `/api/v1/procurement/requisitions/${buildQueryString(params)}`
    );
  },

  async getRequisition(id: string): Promise<PurchaseRequisition> {
    return api.get<PurchaseRequisition>(`/api/v1/procurement/requisitions/${id}/`);
  },

  async createRequisition(
    data: CreateRequisitionPayload
  ): Promise<ApiSchema<"CreateRequisitionResponse">> {
    return api.post<ApiSchema<"CreateRequisitionResponse">>(
      "/api/v1/procurement/requisitions/",
      data
    );
  },

  async updateRequisition(
    id: string,
    data: UpdateDraftRequisitionPayload
  ): Promise<ApiSchema<"UpdateDraftRequisitionResponse">> {
    return api.put<ApiSchema<"UpdateDraftRequisitionResponse">>(
      `/api/v1/procurement/requisitions/${id}/`,
      data
    );
  },

  async submitRequisition(id: string): Promise<ApiSchema<"SubmitRequisitionResponse">> {
    return api.post<ApiSchema<"SubmitRequisitionResponse">>(
      `/api/v1/procurement/requisitions/${id}/submit/`,
      {}
    );
  },

  async approveRequisition(id: string): Promise<ApiSchema<"ApproveRequisitionResponse">> {
    return api.post<ApiSchema<"ApproveRequisitionResponse">>(
      `/api/v1/procurement/requisitions/${id}/approve/`,
      {}
    );
  },

  async rejectRequisition(
    id: string,
    rejectionReason: string
  ): Promise<ApiSchema<"RejectRequisitionResponse">> {
    const body: ApiSchema<"RejectRequisitionRequestRequest"> = {
      rejection_reason: rejectionReason,
    };
    return api.post<ApiSchema<"RejectRequisitionResponse">>(
      `/api/v1/procurement/requisitions/${id}/reject/`,
      body
    );
  },

  async returnRequisition(id: string): Promise<ApiSchema<"ReturnRequisitionResponse">> {
    return api.post<ApiSchema<"ReturnRequisitionResponse">>(
      `/api/v1/procurement/requisitions/${id}/return/`,
      {}
    );
  },

  async getRequisitionFulfillment(id: string): Promise<RequisitionFulfillment> {
    return api.get<RequisitionFulfillment>(
      `/api/v1/procurement/requisitions/${id}/fulfillment/`
    );
  },

  // Purchase Orders
  async getOrders(params?: ListOrdersParams): Promise<PaginatedResponse<PurchaseOrder>> {
    return api.get<PaginatedResponse<PurchaseOrder>>(
      `/api/v1/procurement/orders/${buildQueryString(params)}`
    );
  },

  async getOrder(id: string): Promise<PurchaseOrder> {
    return api.get<PurchaseOrder>(`/api/v1/procurement/orders/${id}/`);
  },

  async createOrder(
    data: CreatePurchaseOrderPayload
  ): Promise<ApiSchema<"CreatePurchaseOrderResponse">> {
    return api.post<ApiSchema<"CreatePurchaseOrderResponse">>("/api/v1/procurement/orders/", data);
  },

  async updateOrder(
    id: string,
    data: UpdateDraftPurchaseOrderPayload
  ): Promise<ApiSchema<"UpdateDraftPurchaseOrderResponse">> {
    return api.put<ApiSchema<"UpdateDraftPurchaseOrderResponse">>(
      `/api/v1/procurement/orders/${id}/`,
      data
    );
  },

  async issueOrder(id: string): Promise<ApiSchema<"IssuePurchaseOrderResponse">> {
    return api.post<ApiSchema<"IssuePurchaseOrderResponse">>(
      `/api/v1/procurement/orders/${id}/issue/`,
      {}
    );
  },

  async cancelOrder(
    id: string,
    cancellationReason: string
  ): Promise<ApiSchema<"CancelPurchaseOrderResponse">> {
    const body: ApiSchema<"CancelPurchaseOrderRequestRequest"> = {
      cancellation_reason: cancellationReason,
    };
    return api.post<ApiSchema<"CancelPurchaseOrderResponse">>(
      `/api/v1/procurement/orders/${id}/cancel/`,
      body
    );
  },

  async closeOrder(id: string): Promise<ApiSchema<"ClosePurchaseOrderResponse">> {
    return api.post<ApiSchema<"ClosePurchaseOrderResponse">>(
      `/api/v1/procurement/orders/${id}/close/`,
      {}
    );
  },

  async getOrderDeliveryPosition(id: string): Promise<OrderDeliveryPosition> {
    return api.get<OrderDeliveryPosition>(`/api/v1/procurement/orders/${id}/delivery-position/`);
  },

  // Goods Receipts
  async getGoodsReceipts(
    params?: ListGoodsReceiptsParams
  ): Promise<PaginatedResponse<GoodsReceiptNote>> {
    return api.get<PaginatedResponse<GoodsReceiptNote>>(
      `/api/v1/procurement/receipts/${buildQueryString(params)}`
    );
  },

  async getGoodsReceipt(id: string): Promise<GoodsReceiptNote> {
    return api.get<GoodsReceiptNote>(`/api/v1/procurement/receipts/${id}/`);
  },

  async createGoodsReceipt(
    data: RecordGoodsReceiptPayload
  ): Promise<ApiSchema<"RecordGoodsReceiptResponse">> {
    return api.post<ApiSchema<"RecordGoodsReceiptResponse">>("/api/v1/procurement/receipts/", data);
  },

  async inspectGoodsReceipt(
    id: string,
    data: InspectGoodsReceiptPayload
  ): Promise<ApiSchema<"InspectGoodsReceiptResponse">> {
    return api.post<ApiSchema<"InspectGoodsReceiptResponse">>(
      `/api/v1/procurement/receipts/${id}/inspect/`,
      data
    );
  },
};
