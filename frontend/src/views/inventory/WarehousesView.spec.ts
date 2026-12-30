import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import WarehousesView from "./WarehousesView.vue";
import { useTenantStore } from "@/stores/tenant";
import { inventoryApi } from "@/api/modules/inventory";

describe("WarehousesView.vue", () => {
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

  it("loads warehouses and inspects details via fetchWarehouseDetail", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "USD",
      },
    ];
    tenantStore.selectOrganization("org-1");

    vi.spyOn(inventoryApi, "getCategories").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue({
      count: 0,
      limit: 200,
      offset: 0,
      results: [],
    });
    vi.spyOn(inventoryApi, "getWarehouses").mockResolvedValue({
      count: 1,
      limit: 200,
      offset: 0,
      results: [
        {
          id: "wh-1",
          name: "Dolo Main Depot",
          code: "WH-DOLO",
          warehouse_type: "regional_hub",
          branch_id: null,
          custodian_id: null,
          is_active: true,
          location_count: 1,
        },
      ],
    });
    const getWhSpy = vi.spyOn(inventoryApi, "getWarehouseDetail").mockResolvedValue({
      id: "wh-1",
      name: "Dolo Main Depot",
      code: "WH-DOLO",
      warehouse_type: "regional_hub",
      branch_id: null,
      custodian_id: null,
      address: "Main Compound Plot 4",
      is_active: true,
      locations: [
        {
          id: "loc-1",
          name: "Rack A",
          code: "RACK-A",
          is_active: true,
        },
      ],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/inventory/warehouses", component: WarehousesView }],
    });
    await router.push("/inventory/warehouses");
    await router.isReady();

    const wrapper = mount(WarehousesView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Dolo Main Depot");
    const viewBtn = wrapper.findAll("button").find((b) => b.text().trim() === "View Details");
    expect(viewBtn).toBeDefined();
    await viewBtn!.trigger("click");
    await flushPromises();

    expect(getWhSpy).toHaveBeenCalledWith("wh-1");
    expect(wrapper.text()).toContain("Main Compound Plot 4");
    expect(wrapper.text()).toContain("Rack A");
  });
});
