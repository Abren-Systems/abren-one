import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import ItemDetailView from "./ItemDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { inventoryApi } from "@/api/modules/inventory";

describe("ItemDetailView.vue", () => {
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

  it("loads item details and switches between batches, balances, and movements tabs", async () => {
    vi.spyOn(inventoryApi, "getItemDetail").mockResolvedValue({
      id: "item-1",
      item_code: "WF-01",
      name: "Water Filter Unit",
      description: "Portable ceramic filter",
      category_id: "cat-1",
      category_name: "WASH",
      category_code: "WASH",
      unit_of_measure: "each",
      item_type: "consumable",
      track_batches: true,
      track_expiry: true,
      reorder_threshold: "10.00",
      default_unit_cost: "120.00",
      is_active: true,
      batches: [{ id: "b-1", batch_number: "LOT-2026-A", manufacture_date: "2026-01-01", expiry_date: "2028-01-01" }],
    });
    vi.spyOn(inventoryApi, "getCategories").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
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
        location_id: null,
        location_name: null,
        location_code: null,
        batch_id: "b-1",
        batch_number: "LOT-2026-A",
        expiry_date: "2028-01-01",
        quantity_on_hand: "24.00",
        quantity_reserved: "0.00",
        available_quantity: "24.00",
        reorder_threshold: "10.00",
        is_low_stock: false,
      }],
    });
    vi.spyOn(inventoryApi, "getLedgerEntries").mockResolvedValue({
      count: 1,
      limit: 100,
      offset: 0,
      results: [{
        id: "le-1",
        transaction_id: "txn-1",
        transaction_number: "TXN-001",
        transaction_type: "receipt_opening",
        transaction_date: "2026-05-01",
        item_id: "item-1",
        item_code: "WF-01",
        item_name: "Water Filter Unit",
        unit_of_measure: "each",
        warehouse_id: "wh-1",
        warehouse_name: "Dolo Depot",
        warehouse_code: "WH-DOLO",
        location_id: null,
        location_name: null,
        batch_id: "b-1",
        batch_number: "LOT-2026-A",
        quantity: "24.00",
        unit_cost: "120.00",
        program_id: null,
        activity_id: null,
      }],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/inventory/items", component: { template: "<div />" } },
        { path: "/inventory/items/:id", component: ItemDetailView },
      ],
    });
    await router.push("/inventory/items/item-1");
    await router.isReady();

    const wrapper = mount(ItemDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Water Filter Unit");
    expect(wrapper.text()).toContain("Portable ceramic filter");

    await wrapper.findAll("[role='tab']").find((t) => t.text().includes("Batches"))!.trigger("click");
    expect(wrapper.text()).toContain("LOT-2026-A");

    await wrapper.findAll("[role='tab']").find((t) => t.text().includes("Balances"))!.trigger("click");
    expect(wrapper.text()).toContain("Dolo Depot");
    expect(wrapper.text()).toContain("24.00");

    await wrapper.findAll("[role='tab']").find((t) => t.text().includes("Movements"))!.trigger("click");
    expect(wrapper.text()).toContain("TXN-001");
  });

  it("edits an item, adds a batch, and handles load errors", async () => {
    vi.spyOn(inventoryApi, "getItemDetail").mockResolvedValue({
      id: "item-1",
      item_code: "WF-01",
      name: "Water Filter Unit",
      description: "Portable ceramic filter",
      category_id: "cat-1",
      category_name: "WASH",
      category_code: "WASH",
      unit_of_measure: "each",
      item_type: "consumable",
      track_batches: true,
      track_expiry: false,
      reorder_threshold: "10.00",
      default_unit_cost: "120.00",
      is_active: true,
      batches: [],
    });
    vi.spyOn(inventoryApi, "getCategories").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [{ id: "cat-1", name: "WASH", code: "WASH", description: "", parent_id: null, parent_name: null }],
    });
    vi.spyOn(inventoryApi, "getBalances").mockResolvedValue({ count: 0, limit: 100, offset: 0, results: [] });
    vi.spyOn(inventoryApi, "getLedgerEntries").mockResolvedValue({ count: 0, limit: 100, offset: 0, results: [] });
    const updateSpy = vi.spyOn(inventoryApi, "updateItem").mockResolvedValue({
      item_id: "item-1",
      name: "Water Filter Unit",
      is_active: true,
    });
    const batchSpy = vi.spyOn(inventoryApi, "createBatch").mockResolvedValue({
      batch_id: "b-2",
      item_id: "item-1",
      batch_number: "LOT-NEW",
      expiry_date: null,
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/inventory/items", component: { template: "<div />" } },
        { path: "/inventory/items/:id", component: ItemDetailView },
      ],
    });
    await router.push("/inventory/items/item-1");
    await router.isReady();
    const wrapper = mount(ItemDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    await wrapper.findAll("button").find((b) => b.text().includes("Edit Item"))!.trigger("click");
    await wrapper.find("#create-item-form").trigger("submit");
    await flushPromises();
    expect(updateSpy).toHaveBeenCalledWith("item-1", expect.objectContaining({ name: "Water Filter Unit" }));

    await wrapper.findAll("button").find((b) => b.text().includes("Add Batch"))!.trigger("click");
    await wrapper.find("#add-batch-form input[type='text']").setValue("LOT-NEW");
    await wrapper.find("#add-batch-form").trigger("submit");
    await flushPromises();
    expect(batchSpy).toHaveBeenCalledWith("item-1", expect.objectContaining({ batch_number: "LOT-NEW" }));

    // Error state on update and batch
    updateSpy.mockRejectedValueOnce(new Error("Item save failed."));
    await wrapper.findAll("button").find((b) => b.text().includes("Edit Item"))!.trigger("click");
    await wrapper.find("#create-item-form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Item save failed.");

    batchSpy.mockRejectedValueOnce(new Error("Batch failed."));
    await wrapper.findAll("button").find((b) => b.text().includes("Add Batch"))!.trigger("click");
    await wrapper.find("#add-batch-form input[type='text']").setValue("LOT-BAD");
    await wrapper.find("#add-batch-form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Batch failed.");
  });
});
