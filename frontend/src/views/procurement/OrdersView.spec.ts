import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import OrdersView from "./OrdersView.vue";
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

  beforeEach(() => {
    const pinia = createPinia();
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
      global: { plugins: [router] },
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
});
