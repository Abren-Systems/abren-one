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
      routes: [
        { path: "/inventory/warehouses", component: WarehousesView },
        { path: "/inventory/warehouses/:id", component: { template: "<div />" } },
      ],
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

    expect(router.currentRoute.value.fullPath).toBe("/inventory/warehouses/wh-1");
    expect(getWhSpy).not.toHaveBeenCalled();
  });

  it("creates, updates, and adds bin locations to warehouses", async () => {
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
    vi.spyOn(inventoryApi, "getWarehouseDetail").mockResolvedValue({
      id: "wh-1",
      name: "Dolo Main Depot",
      code: "WH-DOLO",
      warehouse_type: "regional_hub",
      branch_id: null,
      custodian_id: null,
      address: "Main Compound",
      is_active: true,
      locations: [],
    });

    const createWhSpy = vi.spyOn(inventoryApi, "createWarehouse").mockResolvedValue({
      warehouse_id: "wh-2",
      name: "East Hub",
      code: "WH-EAST",
      warehouse_type: "regional_depot",
    });
    const updateWhSpy = vi.spyOn(inventoryApi, "updateWarehouse").mockResolvedValue({
      warehouse_id: "wh-1",
      name: "Dolo Main Depot",
      code: "WH-DOLO",
      is_active: true,
    });
    const createLocSpy = vi.spyOn(inventoryApi, "createLocation").mockResolvedValue({
      location_id: "loc-1",
      warehouse_id: "wh-1",
      name: "Cold Zone 1",
      code: "CZ-1",
      is_active: true,
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/inventory/warehouses", component: WarehousesView }],
    });
    await router.push("/inventory/warehouses");
    await router.isReady();

    const wrapper = mount(WarehousesView, { global: { plugins: [router] } });
    await flushPromises();

    // 1. Create Warehouse
    const addBtn = wrapper.findAll("button").find((b) => b.text().includes("+ New Warehouse"));
    expect(addBtn).toBeDefined();
    await addBtn!.trigger("click");
    await wrapper.find("#create-warehouse-form input[placeholder*='Central']").setValue("East Hub");
    await wrapper.find("#create-warehouse-form input[placeholder*='WH-']").setValue("wh-east");
    await wrapper.find("#create-warehouse-form").trigger("submit");
    await flushPromises();
    expect(createWhSpy).toHaveBeenCalledWith(
      expect.objectContaining({ name: "East Hub", code: "WH-EAST" })
    );

    // 2. Edit Warehouse
    const editBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Edit");
    expect(editBtn).toBeDefined();
    await editBtn!.trigger("click");
    await flushPromises();
    await wrapper.find("#create-warehouse-form").trigger("submit");
    await flushPromises();
    expect(updateWhSpy).toHaveBeenCalledWith(
      "wh-1",
      expect.objectContaining({ name: "Dolo Main Depot" })
    );

    // 3. Add Location
    const locBtn = wrapper.findAll("button").find((b) => b.text().trim() === "+ Location");
    expect(locBtn).toBeDefined();
    await locBtn!.trigger("click");
    await wrapper.find("#add-location-form input[placeholder*='Shelf']").setValue("Cold Zone 1");
    await wrapper.find("#add-location-form input[placeholder*='SH-']").setValue("cz-1");
    await wrapper.find("#add-location-form").trigger("submit");
    await flushPromises();
    expect(createLocSpy).toHaveBeenCalledWith("wh-1", {
      warehouseId: "wh-1",
      name: "Cold Zone 1",
      code: "CZ-1",
    });
  });
});
