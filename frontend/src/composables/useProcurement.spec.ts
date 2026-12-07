import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useProcurement } from "./useProcurement";
import { procurementApi } from "@/api/modules/procurement";
import { useTenantStore } from "@/stores/tenant";

describe("useProcurement composable", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const tenant = useTenantStore();
    tenant.selectOrganization("org-procurement-200");
    vi.restoreAllMocks();
  });

  it("loads vendors, requisitions, orders, and receipts successfully", async () => {
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue([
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
    ]);
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue([]);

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
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue([]);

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
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue([]);

    const proc = useProcurement();
    await proc.issueOrder("po-5678");

    expect(issueSpy).toHaveBeenCalledWith("po-5678");
    expect(proc.successMessage.value).toBe("Purchase Order issued to vendor.");
  });

  it("closes purchase order and updates success message", async () => {
    const closeSpy = vi
      .spyOn(procurementApi, "closeOrder")
      .mockResolvedValue({ order_id: "po-5678", order_number: "PO-001", status: "closed" });
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue([]);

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
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue([]);
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue([]);

    const proc = useProcurement();
    await proc.returnRequisition("req-1234");

    expect(returnSpy).toHaveBeenCalledWith("req-1234");
    expect(proc.successMessage.value).toBe("Requisition returned to draft.");
  });
});
