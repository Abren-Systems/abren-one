import { api, buildQueryString } from "../client";
import type {
  GoodsReceiptNote,
  OrderDeliveryPosition,
  PurchaseOrder,
  PurchaseRequisition,
  RequisitionFulfillment,
  Vendor,
} from "@/types/procurement";

// ─── List filter param types ─────────────────────────────────────────────────

export interface ListVendorsParams {
  vendor_type?: string;
  is_active?: boolean;
  verification_status?: string;
  limit?: number;
  offset?: number;
}

export interface ListRequisitionsParams {
  authorization_status?: string;
  requested_by?: string;
  limit?: number;
  offset?: number;
}

export interface ListOrdersParams {
  status?: string;
  vendor_id?: string;
  limit?: number;
  offset?: number;
}

export interface ListGoodsReceiptsParams {
  purchase_order_id?: string;
  limit?: number;
  offset?: number;
}

// ─── API ─────────────────────────────────────────────────────────────────────

export const procurementApi = {
  // Vendors
  async getVendors(params?: ListVendorsParams): Promise<Vendor[]> {
    return api.get<Vendor[]>(`/api/v1/procurement/vendors/${buildQueryString(params)}`);
  },

  async createVendor(data: unknown): Promise<{ vendor_id: string }> {
    return api.post("/api/v1/procurement/vendors/", data);
  },

  async deactivateVendor(vendorId: string): Promise<void> {
    return api.post(`/api/v1/procurement/vendors/${vendorId}/deactivate/`, {});
  },

  // Requisitions
  async getRequisitions(params?: ListRequisitionsParams): Promise<PurchaseRequisition[]> {
    return api.get<PurchaseRequisition[]>(
      `/api/v1/procurement/requisitions/${buildQueryString(params)}`
    );
  },

  async getRequisition(id: string): Promise<PurchaseRequisition> {
    return api.get<PurchaseRequisition>(`/api/v1/procurement/requisitions/${id}/`);
  },

  async createRequisition(data: unknown): Promise<{ requisition_id: string }> {
    return api.post("/api/v1/procurement/requisitions/", data);
  },

  async submitRequisition(id: string): Promise<void> {
    return api.post(`/api/v1/procurement/requisitions/${id}/submit/`, {});
  },

  async approveRequisition(id: string): Promise<void> {
    return api.post(`/api/v1/procurement/requisitions/${id}/approve/`, {});
  },

  async rejectRequisition(id: string, reason: string): Promise<void> {
    return api.post(`/api/v1/procurement/requisitions/${id}/reject/`, { reason });
  },

  async returnRequisition(
    id: string
  ): Promise<{ requisition_id: string; requisition_number: string; authorization_status: string }> {
    return api.post(`/api/v1/procurement/requisitions/${id}/return/`, {});
  },

  async getRequisitionFulfillment(id: string): Promise<RequisitionFulfillment> {
    return api.get<RequisitionFulfillment>(`/api/v1/procurement/requisitions/${id}/fulfillment/`);
  },

  // Purchase Orders
  async getOrders(params?: ListOrdersParams): Promise<PurchaseOrder[]> {
    return api.get<PurchaseOrder[]>(`/api/v1/procurement/orders/${buildQueryString(params)}`);
  },

  async getOrder(id: string): Promise<PurchaseOrder> {
    return api.get<PurchaseOrder>(`/api/v1/procurement/orders/${id}/`);
  },

  async createOrder(data: unknown): Promise<{ order_id: string }> {
    return api.post("/api/v1/procurement/orders/", data);
  },

  async issueOrder(id: string): Promise<void> {
    return api.post(`/api/v1/procurement/orders/${id}/issue/`, {});
  },

  async cancelOrder(id: string, reason: string): Promise<void> {
    return api.post(`/api/v1/procurement/orders/${id}/cancel/`, { reason });
  },

  async closeOrder(id: string): Promise<{ order_id: string; order_number: string; status: string }> {
    return api.post(`/api/v1/procurement/orders/${id}/close/`, {});
  },

  async getOrderDeliveryPosition(id: string): Promise<OrderDeliveryPosition> {
    return api.get<OrderDeliveryPosition>(`/api/v1/procurement/orders/${id}/delivery-position/`);
  },

  // Goods Receipts
  async getGoodsReceipts(params?: ListGoodsReceiptsParams): Promise<GoodsReceiptNote[]> {
    return api.get<GoodsReceiptNote[]>(
      `/api/v1/procurement/receipts/${buildQueryString(params)}`
    );
  },

  async getGoodsReceipt(id: string): Promise<GoodsReceiptNote> {
    return api.get<GoodsReceiptNote>(`/api/v1/procurement/receipts/${id}/`);
  },

  async createGoodsReceipt(data: unknown): Promise<{ goods_receipt_id: string }> {
    return api.post("/api/v1/procurement/receipts/", data);
  },

  async inspectGoodsReceipt(id: string, data: unknown): Promise<void> {
    return api.post(`/api/v1/procurement/receipts/${id}/inspect/`, data);
  },
};
