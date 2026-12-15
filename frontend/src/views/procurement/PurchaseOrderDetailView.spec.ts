import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import PurchaseOrderDetailView from "./PurchaseOrderDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { procurementApi } from "@/api/modules/procurement";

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

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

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

    const wrapper = mount(PurchaseOrderDetailView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("PO-2026-001");
    expect(wrapper.text()).toContain("Water Filter Unit");

    const issueBtn = wrapper.findAll("button").find((b) => b.text().includes("Issue Order"));
    expect(issueBtn).toBeDefined();
    await issueBtn!.trigger("click");
    await flushPromises();

    expect(issueSpy).toHaveBeenCalledWith("po-1");
  });
});
