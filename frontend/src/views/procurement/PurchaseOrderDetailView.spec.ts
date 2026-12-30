import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import PurchaseOrderDetailView from "./PurchaseOrderDetailView.vue";
import CreatePurchaseOrderModal from "@/components/procurement/modals/CreatePurchaseOrderModal.vue";
import RecordGoodsReceiptModal from "@/components/procurement/modals/RecordGoodsReceiptModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { procurementApi } from "@/api/modules/procurement";
import type { PurchaseOrder } from "@/types/procurement";

describe("PurchaseOrderDetailView.vue", () => {
  beforeAll(() => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    }
  });

  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
  });

  function setOwnerTenant() {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");
  }

  function makeOrder(status: "draft" | "issued" = "issued"): PurchaseOrder {
    return {
      id: "po-1",
      order_number: "PO-2026-001",
      vendor_id: "v-1",
      vendor_name: "Sahel Logistics Ltd",
      requisition_id: null,
      requisition_number: "",
      status,
      currency: "USD",
      total_amount: "1200.00",
      payment_terms: "Net 30",
      issued_at: status === "issued" ? "2026-05-01T10:00:00Z" : null,
      created_at: "2026-05-01T09:00:00Z",
      item_count: 1,
      expected_delivery_date: "2026-06-15",
      delivery_address: "Dolo Depot",
      notes: "",
      items: [
        {
          id: "poi-1",
          description: "Water Filter Unit",
          quantity: 10,
          unit: "each",
          unit_price: 120,
          line_total: 1200,
          quantity_received: 0,
          quantity_accepted: 0,
          quantity_outstanding: 10,
        },
      ],
    };
  }

  function mockOrderDetail(order: PurchaseOrder) {
    vi.spyOn(procurementApi, "getOrder").mockResolvedValue(order);
    vi.spyOn(procurementApi, "getOrderDeliveryPosition").mockResolvedValue({
      order_id: order.id,
      order_number: order.order_number,
      status: order.status,
      delivery_position: "awaiting_delivery",
      items: [],
    });
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
  }

  async function mountOrderDetail() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/orders", component: { template: "<div />" } },
        { path: "/procurement/receipts", component: { template: "<div />" } },
        { path: "/procurement/orders/:id", component: PurchaseOrderDetailView },
      ],
    });
    await router.push("/procurement/orders/po-1");
    await router.isReady();
    const wrapper = mount(PurchaseOrderDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();
    return { wrapper, router };
  }

  it("loads PO items, delivery position, linked receipts, and issues draft orders", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");

    const draftOrder = {
      id: "po-1",
      order_number: "PO-2026-001",
      vendor_id: "v-1",
      vendor_name: "Sahel Logistics Ltd",
      requisition_id: null,
      requisition_number: "",
      status: "draft",
      currency: "USD",
      total_amount: "1200.00",
      payment_terms: "Net 30",
      issued_at: null,
      expected_delivery_date: "2026-06-15",
      delivery_address: "Dolo Depot",
      notes: "",
      created_at: "2026-06-01T10:00:00Z",
      item_count: 1,
      items: [
        {
          id: "poi-1",
          description: "Water Filter Unit",
          quantity: "10.00",
          unit: "each",
          unit_price: "120.00",
          line_total: "1200.00",
          quantity_received: "0.00",
          quantity_accepted: "0.00",
          quantity_outstanding: "10.00",
        },
      ],
    };

    vi.spyOn(procurementApi, "getOrder")
      .mockResolvedValueOnce(draftOrder)
      .mockResolvedValueOnce({ ...draftOrder, status: "issued" });
    vi.spyOn(procurementApi, "getOrderDeliveryPosition").mockResolvedValue({
      order_id: "po-1",
      order_number: "PO-2026-001",
      status: "issued",
      delivery_position: "awaiting_delivery",
      items: [
        {
          po_item_id: "poi-1",
          description: "Water Filter Unit",
          quantity_ordered: "10.00",
          unit: "each",
          unit_price: "120.00",
          quantity_received: "0.00",
          quantity_accepted: "0.00",
          quantity_rejected: "0.00",
          quantity_outstanding: "10.00",
        },
      ],
    });
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    const issueSpy = vi.spyOn(procurementApi, "issueOrder").mockResolvedValue({
      order_id: "po-1",
      order_number: "PO-2026-001",
      status: "issued",
      issued_at: "2026-06-02T10:00:00Z",
      payment_terms: "Net 30",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/orders", component: { template: "<div />" } },
        { path: "/procurement/orders/:id", component: PurchaseOrderDetailView },
      ],
    });
    await router.push("/procurement/orders/po-1");
    await router.isReady();

    const wrapper = mount(PurchaseOrderDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("PO-2026-001");
    expect(wrapper.text()).toContain("Water Filter Unit");

    const issueBtn = wrapper.findAll("button").find((b) => b.text().includes("Issue Order"));
    expect(issueBtn).toBeDefined();
    await issueBtn!.trigger("click");
    await flushPromises();

    expect(issueSpy).toHaveBeenCalledWith("po-1");
  });

  it("shows a clear error when issuing a draft order fails", async () => {
    setOwnerTenant();
    const order = makeOrder("draft");
    mockOrderDetail(order);
    vi.spyOn(procurementApi, "issueOrder").mockRejectedValue(
      new ApiError(400, { detail: "The vendor is inactive." })
    );

    const { wrapper } = await mountOrderDetail();
    const issueButton = wrapper.findAll("button").find((button) => button.text().includes("Issue Order"));
    await issueButton!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("The vendor is inactive.");
  });

  it("validates the cancellation reason and reports cancellation failures", async () => {
    setOwnerTenant();
    mockOrderDetail(makeOrder());
    const cancelSpy = vi.spyOn(procurementApi, "cancelOrder").mockRejectedValue(
      new ApiError(400, { detail: "The order cannot be cancelled after receipt." })
    );
    const { wrapper } = await mountOrderDetail();

    const cancelButton = wrapper.findAll("button").find((button) => button.text().trim() === "Cancel Order");
    await cancelButton!.trigger("click");
    const modal = wrapper.find("dialog[open]");
    await modal.find("form").trigger("submit");
    expect(cancelSpy).not.toHaveBeenCalled();

    await modal.find("#po-cancel-reason").setValue("  Supplier withdrew  ");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(cancelSpy).toHaveBeenCalledWith("po-1", "Supplier withdrew");
    expect(wrapper.text()).toContain("The order cannot be cancelled after receipt.");
    expect(wrapper.find("dialog[open]").exists()).toBe(true);
  });

  it("records a goods receipt and navigates to the receipt list", async () => {
    setOwnerTenant();
    mockOrderDetail(makeOrder());
    vi.spyOn(procurementApi, "createGoodsReceipt").mockResolvedValue({
      receipt_id: "gr-1",
      goods_receipt_id: "gr-1",
      receipt_number: "GR-2026-001",
      purchase_order_id: "po-1",
      receipt_type: "delivery",
      is_fully_inspected: false,
    });
    const { wrapper, router } = await mountOrderDetail();

    const receiveButton = wrapper.findAll("button").find((button) => button.text().includes("Receive Delivery"));
    await receiveButton!.trigger("click");
    wrapper.getComponent(RecordGoodsReceiptModal).vm.$emit("submit", {
      purchase_order_id: "po-1",
      received_date: "2026-06-10",
      receipt_type: "delivery",
      items: [],
    });
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/procurement/receipts");
  });

  it("keeps the draft-order editor open and shows an API error after a failed save", async () => {
    setOwnerTenant();
    mockOrderDetail(makeOrder("draft"));
    vi.spyOn(procurementApi, "getVendors").mockRejectedValue(new Error("Vendor list unavailable"));
    vi.spyOn(procurementApi, "updateOrder").mockRejectedValue(
      new ApiError(400, { detail: "An order item has an invalid quantity." })
    );
    const { wrapper } = await mountOrderDetail();

    const editButton = wrapper.findAll("button").find((button) => button.text().includes("Edit Draft"));
    await editButton!.trigger("click");
    await flushPromises();
    wrapper.getComponent(CreatePurchaseOrderModal).vm.$emit("submit", {
      vendor_id: "v-1",
      currency: "USD",
      items: [],
    });
    await flushPromises();

    expect(wrapper.text()).toContain("An order item has an invalid quantity.");
    expect(wrapper.getComponent(CreatePurchaseOrderModal).props("show")).toBe(true);
  });

  it("closes a purchase order and reloads its updated details", async () => {
    setOwnerTenant();
    const order = makeOrder("issued");
    const getSpy = vi.spyOn(procurementApi, "getOrder").mockResolvedValue(order);
    vi.spyOn(procurementApi, "getOrderDeliveryPosition").mockResolvedValue({
      order_id: order.id,
      order_number: order.order_number,
      status: order.status,
      delivery_position: "fully_delivered",
      items: [],
    });
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    const closeSpy = vi.spyOn(procurementApi, "closeOrder").mockResolvedValue({
      order_id: order.id,
      order_number: order.order_number,
      status: "closed",
    });
    const toastStore = useToastStore();
    const { wrapper } = await mountOrderDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Close Order")!.trigger("click");
    const dialog = wrapper.find("dialog[open]");
    await dialog.findAll("button").find((button) => button.text() === "Close Order")!.trigger("click");
    await flushPromises();

    expect(closeSpy).toHaveBeenCalledWith("po-1");
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(wrapper.find("dialog[open]").exists()).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Purchase Order closed.")).toBe(true);
  });

  it("keeps the close confirmation open and displays errors when closing fails", async () => {
    setOwnerTenant();
    mockOrderDetail(makeOrder());
    vi.spyOn(procurementApi, "closeOrder").mockRejectedValue(
      new ApiError(400, {
        message: "Outstanding deliveries remain.",
      })
    );
    const { wrapper } = await mountOrderDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Close Order")!.trigger("click");
    const dialog = wrapper.find("dialog[open]");
    await dialog.findAll("button").find((button) => button.text() === "Close Order")!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Outstanding deliveries remain.");
    expect(wrapper.find("dialog[open]").exists()).toBe(true);
  });

  it("keeps the receipt form open and shows validation errors after recording fails", async () => {
    setOwnerTenant();
    mockOrderDetail(makeOrder());
    vi.spyOn(procurementApi, "createGoodsReceipt").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Goods receipt could not be recorded.",
        details: [{ field: "items", message: "Received quantity exceeds the outstanding amount.", code: "invalid" }],
      })
    );
    const { wrapper } = await mountOrderDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Receive Delivery")!.trigger("click");
    wrapper.getComponent(RecordGoodsReceiptModal).vm.$emit("submit", {
      purchase_order_id: "po-1",
      received_date: "2026-06-10",
      receipt_type: "delivery",
      items: [{ po_item_id: "poi-1", quantity_received: 11 }],
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Goods receipt could not be recorded.");
    expect(wrapper.text()).toContain("Received quantity exceeds the outstanding amount.");
    expect(wrapper.getComponent(RecordGoodsReceiptModal).props("show")).toBe(true);
  });

  it("surfaces an error when the purchase order itself cannot be loaded", async () => {
    setOwnerTenant();
    vi.spyOn(procurementApi, "getOrder").mockRejectedValue(new Error("Order service unavailable."));
    vi.spyOn(procurementApi, "getOrderDeliveryPosition").mockResolvedValue({
      order_id: "po-1",
      order_number: "PO-2026-001",
      status: "issued",
      delivery_position: "awaiting_delivery",
      items: [],
    });
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });

    const { wrapper } = await mountOrderDetail();

    expect(wrapper.text()).toContain("Order service unavailable.");
  });
});
