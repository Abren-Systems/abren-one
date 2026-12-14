import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import RequisitionDetailView from "./RequisitionDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { procurementApi } from "@/api/modules/procurement";

describe("RequisitionDetailView", () => {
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

  it("loads requisition details, line items, and linked orders", async () => {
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

    vi.spyOn(procurementApi, "getRequisition").mockResolvedValue({
      id: "req-1",
      requisition_number: "REQ-2026-001",
      title: "Emergency Medical Supplies",
      authorization_status: "submitted",
      currency: "USD",
      total_estimated_cost: "1500.00",
      requested_by: "user-1",
      approved_by: null,
      approved_at: null,
      notes: "Urgent clinic restock",
      created_at: "2026-05-01T10:00:00Z",
      item_count: 1,
      items: [
        {
          id: "ri-1",
          description: "First Aid Kits",
          quantity: 30,
          unit: "kits",
          estimated_unit_price: "50.00",
          line_total: "1500.00",
          program_id: null,
          activity_id: null,
          department_id: null,
          allocated_quantity: "0.00",
          outstanding_quantity: "30.00",
        },
      ],
    });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "po-1",
          order_number: "PO-2026-009",
          vendor_id: "v-1",
          vendor_name: "MedSupply Co",
          requisition_id: "req-1",
          requisition_number: "REQ-2026-001",
          status: "issued",
          currency: "USD",
          total_amount: "1500.00",
          payment_terms: "Net 30",
          issued_at: "2026-05-02T10:00:00Z",
          created_at: "2026-05-02T10:00:00Z",
          item_count: 1,
        },
      ],
    });
    vi.spyOn(procurementApi, "getRequisitionFulfillment").mockResolvedValue({
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      authorization_status: "submitted",
      fulfillment_position: "PARTIALLY_FULFILLED",
      items: [
        {
          item_id: "ri-1",
          description: "First Aid Kits",
          quantity_requested: "30.00",
          unit: "kits",
          quantity_ordered: "20.00",
          quantity_accepted: "10.00",
          quantity_outstanding_order: "10.00",
          quantity_outstanding_delivery: "10.00",
        },
      ],
    });
    const returnSpy = vi.spyOn(procurementApi, "returnRequisition").mockResolvedValue({
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      authorization_status: "draft",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement", component: { template: "<div />" } },
        { path: "/procurement/requisitions/:id", component: RequisitionDetailView },
      ],
    });
    await router.push("/procurement/requisitions/req-1");
    await router.isReady();

    const wrapper = mount(RequisitionDetailView, {
      global: {
        plugins: [pinia, router],
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain("REQ-2026-001");
    expect(wrapper.text()).toContain("Emergency Medical Supplies");
    expect(wrapper.text()).toContain("First Aid Kits");
    expect(wrapper.text()).toContain("Partially Fulfilled");
    expect(wrapper.text()).toContain("Approve");
    expect(wrapper.text()).toContain("Return to Draft");
    expect(wrapper.text()).toContain("Reject");

    const tabs = wrapper.findAll("[role='tab']");
    await tabs[1].trigger("click");
    expect(wrapper.text()).toContain("10.00 kits");

    await tabs[2].trigger("click");
    expect(wrapper.text()).toContain("PO-2026-009");
    expect(wrapper.text()).toContain("MedSupply Co");

    const returnBtn = wrapper.findAll("button").find((b) => b.text() === "Return to Draft");
    await returnBtn!.trigger("click");
    await flushPromises();
    expect(returnSpy).toHaveBeenCalledWith("req-1");
  });
});
