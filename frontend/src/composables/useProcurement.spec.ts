import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useProcurement } from "./useProcurement";
import { procurementApi } from "@/api/modules/procurement";
import { useTenantStore } from "@/stores/tenant";
import type { PaginatedResponse } from "@/types/api";

const pageOf = <T>(results: T[], count = results.length): PaginatedResponse<T> => ({
  count,
  limit: 25,
  offset: 0,
  results,
});

describe("useProcurement composable", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const tenant = useTenantStore();
    tenant.selectOrganization("org-procurement-200");
    vi.restoreAllMocks();
  });

  it("loads vendors, requisitions, orders, and receipts successfully", async () => {
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue(pageOf([
      {
        id: "v-1",
        name: "Pharma Supplies Ltd",
        vendor_type: "goods",
        tax_id: "TAX-123",
        country: "ET",
        contact_name: "Abebe",
        email: "abebe@pharma.com",
        default_currency: "USD",
        verification_status: "verified",
        is_active: true,
      },
    ]));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(pageOf([]));

    const proc = useProcurement();
    await proc.loadData();

    expect(proc.vendors.value.length).toBe(1);
    expect(proc.vendors.value[0].name).toBe("Pharma Supplies Ltd");
    expect(proc.isLoading.value).toBe(false);
    expect(proc.errorMessage.value).toBeNull();
  });

  it("submits requisition approval and updates success message", async () => {
    const approveSpy = vi.spyOn(procurementApi, "approveRequisition").mockResolvedValue({
      requisition_id: "req-1234",
      requisition_number: "REQ-001",
      authorization_status: "approved",
      approved_by: "user-1",
      approved_at: "2026-05-01T10:00:00Z",
    });
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(pageOf([]));

    const proc = useProcurement();
    await proc.approveRequisition("req-1234");

    expect(approveSpy).toHaveBeenCalledWith("req-1234");
    expect(proc.successMessage.value).toBe("Requisition approved.");
  });

  it("issues purchase order and refreshes state", async () => {
    const issueSpy = vi.spyOn(procurementApi, "issueOrder").mockResolvedValue({
      order_id: "po-5678",
      order_number: "PO-001",
      status: "issued",
      issued_at: "2026-05-02T10:00:00Z",
      payment_terms: "Net 30",
    });
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(pageOf([]));

    const proc = useProcurement();
    await proc.issueOrder("po-5678");

    expect(issueSpy).toHaveBeenCalledWith("po-5678");
    expect(proc.successMessage.value).toBe("Purchase Order issued to vendor.");
  });

  it("closes purchase order and updates success message", async () => {
    const closeSpy = vi
      .spyOn(procurementApi, "closeOrder")
      .mockResolvedValue({ order_id: "po-5678", order_number: "PO-001", status: "closed" });
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(pageOf([]));

    const proc = useProcurement();
    await proc.closeOrder("po-5678");

    expect(closeSpy).toHaveBeenCalledWith("po-5678");
    expect(proc.successMessage.value).toBe("Purchase Order closed.");
  });

  it("returns requisition to draft and updates success message", async () => {
    const returnSpy = vi
      .spyOn(procurementApi, "returnRequisition")
      .mockResolvedValue({
        requisition_id: "req-1234",
        requisition_number: "REQ-001",
        authorization_status: "draft",
      });
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(pageOf([]));

    const proc = useProcurement();
    await proc.returnRequisition("req-1234");

    expect(returnSpy).toHaveBeenCalledWith("req-1234");
    expect(proc.successMessage.value).toBe("Requisition returned to draft.");
  });

  it("supports server pagination and filters for requisitions", async () => {
    const spy = vi
      .spyOn(procurementApi, "getRequisitions")
      .mockResolvedValue({ count: 42, limit: 25, offset: 25, results: [] });

    const { requisitionsPagination } = useProcurement("requisitions");
    await requisitionsPagination.setPage(2);
    expect(spy).toHaveBeenLastCalledWith({ limit: 25, offset: 25 });
    expect(requisitionsPagination.totalItems).toBe(42);

    await requisitionsPagination.setFilters({ authorization_status: "submitted" });
    expect(spy).toHaveBeenLastCalledWith({
      authorization_status: "submitted",
      limit: 25,
      offset: 0,
    });
  });

  it("updates vendor, draft requisition, and draft purchase order", async () => {
    const vendorSpy = vi.spyOn(procurementApi, "updateVendor").mockResolvedValue({
      vendor_id: "v-1",
      name: "Acme Updated",
      vendor_type: "goods",
      is_active: true,
      verification_status: "verified",
    });
    const reqSpy = vi.spyOn(procurementApi, "updateRequisition").mockResolvedValue({
      requisition_id: "req-1",
      requisition_number: "REQ-1",
      title: "Updated Req",
      authorization_status: "draft",
      total_estimated_cost: "200.00",
    });
    const orderSpy = vi.spyOn(procurementApi, "updateOrder").mockResolvedValue({
      order_id: "po-1",
      order_number: "PO-1",
      status: "draft",
      total_amount: "500.00",
    });
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue(pageOf([]));
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(pageOf([]));

    const proc = useProcurement();

    await proc.updateVendor("v-1", { name: "Acme Updated", verification_status: "verified" });
    expect(vendorSpy).toHaveBeenCalledWith("v-1", {
      name: "Acme Updated",
      verification_status: "verified",
    });
    expect(proc.successMessage.value).toBe("Vendor updated successfully.");

    await proc.updateRequisition("req-1", { title: "Updated Req" });
    expect(reqSpy).toHaveBeenCalledWith("req-1", { title: "Updated Req" });
    expect(proc.successMessage.value).toBe("Draft requisition updated.");

    await proc.updateOrder("po-1", { notes: "Urgent delivery" });
    expect(orderSpy).toHaveBeenCalledWith("po-1", { notes: "Urgent delivery" });
    expect(proc.successMessage.value).toBe("Draft purchase order updated.");
  });
});
