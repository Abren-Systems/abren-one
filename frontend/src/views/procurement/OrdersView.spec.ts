import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import OrdersView from "./OrdersView.vue";
import CreatePurchaseOrderModal from "@/components/procurement/modals/CreatePurchaseOrderModal.vue";
import RecordGoodsReceiptModal from "@/components/procurement/modals/RecordGoodsReceiptModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { procurementApi } from "@/api/modules/procurement";
import type { PurchaseOrder, PurchaseOrderSummary } from "@/types/procurement";

describe("OrdersView.vue", () => {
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

  function setupOwnerTenant() {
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

  function makeRouter() {
    return createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/orders", component: OrdersView },
        { path: "/procurement/orders/:id", component: { template: "<div />" } },
        { path: "/procurement/receipts", component: { template: "<div />" } },
      ],
    });
  }

  function makeOrder(status: "draft" | "issued" = "issued"): PurchaseOrderSummary {
    return {
      id: "po-1",
      order_number: "PO-2026-001",
      vendor_id: "v-1",
      vendor_name: "Sahel Logistics Ltd",
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      status,
      currency: "USD",
      total_amount: "1200.00",
      payment_terms: "Net 30",
      issued_at: status === "issued" ? "2026-05-01T10:00:00Z" : null,
      created_at: "2026-05-01T09:00:00Z",
      item_count: 1,
    };
  }

  function makeFullOrder(summaryOrder = makeOrder()): PurchaseOrder {
    return {
      ...summaryOrder,
      expected_delivery_date: "2026-05-15",
      delivery_address: "Dolo Depot",
      notes: "",
      items: [
        {
          id: "poi-1",
          description: "Water Filter Unit",
          quantity: 10,
          unit: "pcs",
          unit_price: 120,
          line_total: 1200,
          quantity_received: 0,
          quantity_accepted: 0,
          quantity_outstanding: 10,
        },
      ],
    };
  }

  function mockOrderLists(orders: PurchaseOrderSummary[]) {
    vi.spyOn(procurementApi, "getVendors").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({
      count: orders.length,
      limit: 25,
      offset: 0,
      results: orders,
    });
  }

  async function mountOrders() {
    const router = makeRouter();
    await router.push("/procurement/orders");
    await router.isReady();
    const wrapper = mount(OrdersView, { global: { plugins: [pinia, router] } });
    await flushPromises();
    return { wrapper, router };
  }

  it("hydrates full purchase order items before opening RecordGoodsReceiptModal", async () => {
    setupOwnerTenant();

    const summaryOrder: PurchaseOrderSummary = {
      id: "po-1",
      order_number: "PO-2026-001",
      vendor_id: "v-1",
      vendor_name: "Sahel Logistics Ltd",
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      status: "issued",
      currency: "USD",
      total_amount: "1200.00",
      payment_terms: "Net 30",
      issued_at: "2026-05-01T10:00:00Z",
      created_at: "2026-05-01T09:00:00Z",
      item_count: 1,
    };

    const fullOrder: PurchaseOrder = {
      ...summaryOrder,
      expected_delivery_date: "2026-05-15",
      delivery_address: "Dolo Depot",
      notes: "",
      items: [
        {
          id: "poi-1",
          description: "Water Filter Unit",
          quantity: 10,
          unit: "pcs",
          unit_price: 120,
          line_total: 1200,
          quantity_received: 0,
          quantity_accepted: 0,
          quantity_outstanding: 10,
        },
      ],
    };

    vi.spyOn(procurementApi, "getVendors").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [summaryOrder],
    });
    const getOrderSpy = vi.spyOn(procurementApi, "getOrder").mockResolvedValue(fullOrder);

    const router = makeRouter();
    await router.push("/procurement/orders");
    await router.isReady();

    const wrapper = mount(OrdersView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    const receiveBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Receive Delivery"));
    expect(receiveBtn).toBeDefined();
    await receiveBtn!.trigger("click");
    await flushPromises();

    expect(getOrderSpy).toHaveBeenCalledWith("po-1");
    expect(wrapper.text()).toContain("Water Filter Unit");
  });

  it("shows a clear error if loading an order for receipt fails", async () => {
    setupOwnerTenant();
    mockOrderLists([makeOrder()]);
    vi.spyOn(procurementApi, "getOrder").mockRejectedValue(new Error("Order details unavailable."));

    const { wrapper } = await mountOrders();
    const receiveButton = wrapper.findAll("button").find((button) => button.text() === "Receive Delivery");
    await receiveButton!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Order details unavailable.");
    expect(wrapper.getComponent(RecordGoodsReceiptModal).props("show")).toBe(false);
  });

  it("requires a nonblank cancellation reason and preserves the dialog when cancellation fails", async () => {
    setupOwnerTenant();
    mockOrderLists([makeOrder()]);
    const cancelSpy = vi.spyOn(procurementApi, "cancelOrder").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Cancellation failed.",
        details: [{ field: "cancellation_reason", message: "Cancellation reason is too short.", code: "invalid" }],
      })
    );
    const { wrapper } = await mountOrders();

    const cancelButton = wrapper.findAll("button").find((button) => button.text() === "Cancel");
    await cancelButton!.trigger("click");
    await flushPromises();

    const reason = wrapper.find("#po-list-cancel-reason");
    const cancelForm = wrapper.findAll("form").find((form) =>
      form.find("#po-list-cancel-reason").exists()
    );
    if (!cancelForm) throw new Error("Cancellation form was not rendered.");

    await reason.setValue("   ");
    await cancelForm.trigger("submit");
    expect(cancelSpy).not.toHaveBeenCalled();

    await reason.setValue("  Vendor cannot fulfill  ");
    await cancelForm.trigger("submit");
    await flushPromises();

    expect(cancelSpy).toHaveBeenCalledWith("po-1", "Vendor cannot fulfill");
    expect(wrapper.text()).toContain("Cancellation failed.");
    expect(wrapper.text()).toContain("Cancellation reason is too short.");
    const cancelDialog = wrapper.findAll("dialog").find((dialog) =>
      dialog.text().includes("Cancel Purchase Order")
    );
    if (!cancelDialog) throw new Error("Cancellation dialog was not rendered.");
    expect((cancelDialog.element as HTMLDialogElement).open).toBe(true);
  });

  it("closes the confirmation dialog after a successful order close", async () => {
    setupOwnerTenant();
    mockOrderLists([makeOrder()]);
    const closeSpy = vi.spyOn(procurementApi, "closeOrder").mockResolvedValue({
      order_id: "po-1",
      order_number: "PO-2026-001",
      status: "closed",
    });
    const { wrapper } = await mountOrders();

    const closeButton = wrapper.findAll("button").find((button) => button.text() === "Close");
    await closeButton!.trigger("click");
    await flushPromises();

    const confirmButton = wrapper.findAll("button").find((button) => button.text() === "Close Order");
    await confirmButton!.trigger("click");
    await flushPromises();

    expect(closeSpy).toHaveBeenCalledWith("po-1");
    const closeDialog = wrapper.findAll("dialog").find((dialog) =>
      dialog.text().includes("Close Purchase Order")
    );
    if (!closeDialog) throw new Error("Close confirmation dialog was not rendered.");
    expect((closeDialog.element as HTMLDialogElement).open).toBe(false);
  });

  it("supports loading, editing, issuing, and creating purchase orders", async () => {
    setupOwnerTenant();
    const draftOrder = makeOrder("draft");
    mockOrderLists([draftOrder]);
    const getOrderSpy = vi.spyOn(procurementApi, "getOrder")
      .mockRejectedValueOnce(new Error("Order details unavailable."))
      .mockResolvedValueOnce(makeFullOrder(draftOrder));
    const updateSpy = vi.spyOn(procurementApi, "updateOrder").mockResolvedValue({
      order_id: "po-1",
      order_number: "PO-2026-001",
      status: "draft",
      total_amount: "1200.00",
    });
    const issueSpy = vi.spyOn(procurementApi, "issueOrder").mockResolvedValue({
      order_id: "po-1",
      order_number: "PO-2026-001",
      status: "issued",
      issued_at: "2026-06-03T10:00:00Z",
      payment_terms: "Net 30",
    });
    const createSpy = vi.spyOn(procurementApi, "createOrder").mockResolvedValue({
      order_id: "po-2",
      order_number: "PO-2026-002",
      vendor_id: "v-1",
      status: "draft",
      total_amount: "1200.00",
    });
    const { wrapper } = await mountOrders();

    const editButton = wrapper.findAll("button").find((button) => button.text() === "Edit");
    await editButton!.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Order details unavailable.");

    await editButton!.trigger("click");
    await flushPromises();
    const orderModal = wrapper.getComponent(CreatePurchaseOrderModal);
    expect(orderModal.props("show")).toBe(true);
    expect(getOrderSpy).toHaveBeenCalledTimes(2);
    orderModal.vm.$emit("submit", {
      vendor_id: "v-1",
      currency: "USD",
      expected_delivery_date: null,
      delivery_address: "Dolo Depot",
      notes: "Updated delivery location",
      items: [{ description: "Water Filter Unit", quantity: 10, unit: "pcs", unit_price: 120 }],
    });
    await flushPromises();
    expect(updateSpy).toHaveBeenCalledWith("po-1", expect.objectContaining({
      vendor_id: "v-1",
      delivery_address: "Dolo Depot",
    }));
    expect(orderModal.props("show")).toBe(false);

    const issueButton = wrapper.findAll("button").find((button) => button.text() === "Issue");
    await issueButton!.trigger("click");
    await flushPromises();
    expect(issueSpy).toHaveBeenCalledWith("po-1");

    const createButton = wrapper.findAll("button").find((button) => button.text() === "+ New Order");
    await createButton!.trigger("click");
    await flushPromises();
    expect(orderModal.props("show")).toBe(true);
    orderModal.vm.$emit("submit", {
      vendor_id: "v-1",
      requisition_id: null,
      currency: "USD",
      expected_delivery_date: null,
      delivery_address: "Dolo Depot",
      notes: "Initial order",
      items: [{ description: "Water Filter Unit", quantity: 10, unit: "pcs", unit_price: 120 }],
    });
    await flushPromises();
    expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({
      vendor_id: "v-1",
      requisition_id: null,
    }));
    expect(orderModal.props("show")).toBe(false);
  });

  it("navigates to receipts after a successful goods receipt", async () => {
    setupOwnerTenant();
    const summaryOrder = makeOrder();
    mockOrderLists([summaryOrder]);
    vi.spyOn(procurementApi, "getOrder").mockResolvedValue(makeFullOrder(summaryOrder));
    vi.spyOn(procurementApi, "createGoodsReceipt").mockResolvedValue({
      receipt_id: "grn-1",
      goods_receipt_id: "grn-1",
      receipt_number: "GRN-2026-001",
      purchase_order_id: "po-1",
      receipt_type: "goods",
      is_fully_inspected: false,
    });
    const { wrapper, router } = await mountOrders();

    const receiveButton = wrapper.findAll("button").find((button) => button.text() === "Receive Delivery");
    await receiveButton!.trigger("click");
    await flushPromises();
    wrapper.getComponent(RecordGoodsReceiptModal).vm.$emit("submit", {
      purchase_order_id: "po-1",
      received_date: "2026-06-02",
      receipt_type: "goods",
      inspection_notes: "",
      items: [{ po_item_id: "poi-1", quantity_received: 10 }],
    });
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/procurement/receipts");
  });

  it("keeps the receipt modal open and shows errors when saving a receipt fails", async () => {
    setupOwnerTenant();
    const summaryOrder = makeOrder();
    mockOrderLists([summaryOrder]);
    vi.spyOn(procurementApi, "getOrder").mockResolvedValue(makeFullOrder(summaryOrder));
    const receiptSpy = vi.spyOn(procurementApi, "createGoodsReceipt").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Receipt could not be recorded.",
        details: [{ field: "items", message: "Received quantity exceeds outstanding quantity.", code: "invalid" }],
      })
    );
    const { wrapper } = await mountOrders();

    const receiveButton = wrapper.findAll("button").find((button) => button.text() === "Receive Delivery");
    await receiveButton!.trigger("click");
    await flushPromises();

    const payload = {
      purchase_order_id: "po-1",
      received_date: "2026-06-02",
      receipt_type: "goods" as const,
      inspection_notes: "",
      items: [{ po_item_id: "poi-1", quantity_received: 10 }],
    };
    wrapper.getComponent(RecordGoodsReceiptModal).vm.$emit("submit", payload);
    await flushPromises();

    expect(receiptSpy).toHaveBeenCalledWith(payload);
    expect(wrapper.text()).toContain("Receipt could not be recorded.");
    expect(wrapper.getComponent(RecordGoodsReceiptModal).props("show")).toBe(true);
  });
});
