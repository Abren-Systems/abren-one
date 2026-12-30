import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import WarehouseDetailView from "./WarehouseDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { inventoryApi } from "@/api/modules/inventory";

describe("WarehouseDetailView.vue", () => {
  let pinia: ReturnType<typeof createPinia>;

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
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
      base_currency: "USD",
    }];
    tenant.selectOrganization("org-1");
  });

  it("loads warehouse details, locations, and stock balances", async () => {
    vi.spyOn(inventoryApi, "getWarehouseDetail").mockResolvedValue({
      id: "wh-1",
      name: "Dolo Depot",
      code: "WH-DOLO",
      warehouse_type: "regional_hub",
      branch_id: null,
      custodian_id: null,
      address: "Main Compound Plot 4",
      is_active: true,
      locations: [{ id: "loc-1", name: "Cold Room A", code: "CR-A", is_active: true }],
    });
    vi.spyOn(inventoryApi, "getBalances").mockResolvedValue({
      count: 1,
      limit: 100,
      offset: 0,
      results: [{
        id: "bal-1",
        item_id: "item-1",
        item_code: "WF-01",
        item_name: "Water Filter Unit",
        unit_of_measure: "each",
        warehouse_id: "wh-1",
        warehouse_name: "Dolo Depot",
        warehouse_code: "WH-DOLO",
        location_id: "loc-1",
        location_name: "Cold Room A",
        location_code: "CR-A",
        batch_id: null,
        batch_number: null,
        expiry_date: null,
        quantity_on_hand: "15.00",
        quantity_reserved: "0.00",
        available_quantity: "15.00",
        reorder_threshold: "5.00",
        is_low_stock: false,
      }],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/inventory/warehouses", component: { template: "<div />" } },
        { path: "/inventory/warehouses/:id", component: WarehouseDetailView },
        { path: "/inventory/items/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/inventory/warehouses/wh-1");
    await router.isReady();

    const wrapper = mount(WarehouseDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Dolo Depot");
    expect(wrapper.text()).toContain("Main Compound Plot 4");

    await wrapper.findAll("[role='tab']").find((t) => t.text().includes("Locations"))!.trigger("click");
    expect(wrapper.text()).toContain("Cold Room A");
    expect(wrapper.text()).toContain("CR-A");

    await wrapper.findAll("[role='tab']").find((t) => t.text().includes("Balances"))!.trigger("click");
    expect(wrapper.text()).toContain("Water Filter Unit");
    expect(wrapper.text()).toContain("15.00");
  });

  it("edits a warehouse, adds a location, and surfaces errors", async () => {
    vi.spyOn(inventoryApi, "getWarehouseDetail").mockResolvedValue({
      id: "wh-1",
      name: "Dolo Depot",
      code: "WH-DOLO",
      warehouse_type: "regional_hub",
      branch_id: null,
      custodian_id: null,
      address: "",
      is_active: true,
      locations: [],
    });
    vi.spyOn(inventoryApi, "getBalances").mockResolvedValue({ count: 0, limit: 100, offset: 0, results: [] });
    const updateSpy = vi.spyOn(inventoryApi, "updateWarehouse").mockResolvedValue({
      warehouse_id: "wh-1",
      name: "Dolo Depot",
      code: "WH-DOLO",
      is_active: true,
    });
    const locSpy = vi.spyOn(inventoryApi, "createLocation").mockResolvedValue({
      location_id: "loc-2",
      warehouse_id: "wh-1",
      name: "Shelf B",
      code: "SH-B",
      is_active: true,
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/inventory/warehouses", component: { template: "<div />" } },
        { path: "/inventory/warehouses/:id", component: WarehouseDetailView },
      ],
    });
    await router.push("/inventory/warehouses/wh-1");
    await router.isReady();
    const wrapper = mount(WarehouseDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    await wrapper.findAll("button").find((b) => b.text().includes("Edit Warehouse"))!.trigger("click");
    await wrapper.find("#create-warehouse-form").trigger("submit");
    await flushPromises();
    expect(updateSpy).toHaveBeenCalledWith("wh-1", expect.objectContaining({ name: "Dolo Depot" }));

    await wrapper.findAll("button").find((b) => b.text().includes("Add Location"))!.trigger("click");
    await wrapper.find("#add-location-form input[placeholder*='Shelf']").setValue("Shelf B");
    await wrapper.find("#add-location-form input[placeholder*='SH-']").setValue("sh-b");
    await wrapper.find("#add-location-form").trigger("submit");
    await flushPromises();
    expect(locSpy).toHaveBeenCalledWith("wh-1", { name: "Shelf B", code: "SH-B" });

    updateSpy.mockRejectedValueOnce(new Error("Warehouse update failed."));
    await wrapper.findAll("button").find((b) => b.text().includes("Edit Warehouse"))!.trigger("click");
    await wrapper.find("#create-warehouse-form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Warehouse update failed.");

    locSpy.mockRejectedValueOnce(new Error("Location failed."));
    await wrapper.findAll("button").find((b) => b.text().includes("Add Location"))!.trigger("click");
    await wrapper.find("#add-location-form input[placeholder*='Shelf']").setValue("Shelf C");
    await wrapper.find("#add-location-form input[placeholder*='SH-']").setValue("sh-c");
    await wrapper.find("#add-location-form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Location failed.");
  });
});
