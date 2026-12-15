import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import RequisitionsView from "./RequisitionsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { procurementApi } from "@/api/modules/procurement";

describe("RequisitionsView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("loads requisitions and displays authorization pipeline", async () => {
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
    }];
    tenant.selectOrganization("org-1");

    vi.spyOn(procurementApi, "getVendors").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [{
        id: "req-1",
        requisition_number: "REQ-2026-001",
        title: "Medical Supplies",
        authorization_status: "submitted",
        currency: "USD",
        total_estimated_cost: "1500.00",
        requested_by: "u-1",
        approved_by: null,
        approved_at: null,
        created_at: "2026-06-01T10:00:00Z",
        item_count: 2,
      }],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/requisitions", component: RequisitionsView },
        { path: "/procurement/requisitions/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/procurement/requisitions");
    await router.isReady();

    const wrapper = mount(RequisitionsView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("REQ-2026-001");
    expect(wrapper.text()).toContain("Medical Supplies");
    expect(wrapper.text()).toContain("Approve");
  });
});
