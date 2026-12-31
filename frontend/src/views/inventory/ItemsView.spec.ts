import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import ItemsView from "./ItemsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { inventoryApi } from "@/api/modules/inventory";

describe("ItemsView.vue", () => {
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

  it("loads catalog items and opens Edit Item modal via getItemDetail", async () => {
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
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "cat-1",
          name: "WASH Supplies",
          code: "WASH",
          description: "",
          parent_id: null,
          parent_name: null,
        },
      ],
    });
    vi.spyOn(inventoryApi, "getWarehouses").mockResolvedValue({
      count: 0,
      limit: 200,
      offset: 0,
      results: [],
    });
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "item-1",
          item_code: "WF-01",
          name: "Water Filter Unit",
          category_id: "cat-1",
          category_name: "WASH Supplies",
          unit_of_measure: "each",
          item_type: "consumable",
          track_batches: false,
          track_expiry: false,
          reorder_threshold: "10.00",
          default_unit_cost: "120.00",
          is_active: true,
        },
      ],
    });
    const getItemSpy = vi.spyOn(inventoryApi, "getItemDetail").mockResolvedValue({
      id: "item-1",
      item_code: "WF-01",
      name: "Water Filter Unit",
      description: "Portable ceramic filter",
      category_id: "cat-1",
      category_name: "WASH Supplies",
      category_code: "WASH",
      unit_of_measure: "each",
      item_type: "consumable",
      track_batches: false,
      track_expiry: false,
      reorder_threshold: "10.00",
      default_unit_cost: "120.00",
      is_active: true,
      batches: [],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/inventory/items", component: ItemsView },
        { path: "/inventory/items/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/inventory/items");
    await router.isReady();

    const wrapper = mount(ItemsView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Water Filter Unit");
    const editBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Edit");
    expect(editBtn).toBeDefined();
    await editBtn!.trigger("click");
    await flushPromises();

    expect(getItemSpy).toHaveBeenCalledWith("item-1");
    expect(wrapper.find("dialog[open]").exists()).toBe(true);
  });

  it("creates categories, items, updates items, registers batches, and inspects item detail", async () => {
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
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "cat-1",
          name: "WASH Supplies",
          code: "WASH",
          description: "",
          parent_id: null,
          parent_name: null,
        },
      ],
    });
    vi.spyOn(inventoryApi, "getWarehouses").mockResolvedValue({
      count: 0,
      limit: 200,
      offset: 0,
      results: [],
    });
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "item-1",
          item_code: "WF-01",
          name: "Water Filter Unit",
          category_id: "cat-1",
          category_name: "WASH Supplies",
          unit_of_measure: "each",
          item_type: "consumable",
          track_batches: true,
          track_expiry: true,
          reorder_threshold: "10.00",
          default_unit_cost: "120.00",
          is_active: true,
        },
      ],
    });
    vi.spyOn(inventoryApi, "getItemDetail").mockResolvedValue({
      id: "item-1",
      item_code: "WF-01",
      name: "Water Filter Unit",
      description: "Portable ceramic filter",
      category_id: "cat-1",
      category_name: "WASH Supplies",
      category_code: "WASH",
      unit_of_measure: "each",
      item_type: "consumable",
      track_batches: true,
      track_expiry: true,
      reorder_threshold: "10.00",
      default_unit_cost: "120.00",
      is_active: true,
      batches: [
        {
          id: "bat-1",
          batch_number: "LOT-2026-01",
          manufacture_date: null,
          expiry_date: "2027-01-01",
        },
      ],
    });

    const createCatSpy = vi.spyOn(inventoryApi, "createCategory").mockResolvedValue({
      category_id: "cat-2",
      name: "Medical",
      code: "MED",
      parent_id: null,
    });
    const createItemSpy = vi.spyOn(inventoryApi, "createItem").mockResolvedValue({
      item_id: "item-2",
      item_code: "KIT-01",
      name: "Hygiene Kit",
      unit_of_measure: "each",
      item_type: "consumable",
    });
    const updateItemSpy = vi.spyOn(inventoryApi, "updateItem").mockResolvedValue({
      item_id: "item-1",
      name: "Water Filter Unit",
      is_active: true,
    });
    const createBatchSpy = vi.spyOn(inventoryApi, "createBatch").mockResolvedValue({
      batch_id: "bat-2",
      item_id: "item-1",
      batch_number: "LOT-99",
      expiry_date: null,
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/inventory/items", component: ItemsView },
        { path: "/inventory/items/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/inventory/items");
    await router.isReady();

    const wrapper = mount(ItemsView, { global: { plugins: [router] } });
    await flushPromises();

    // 1. Create Category
    const addCatBtn = wrapper.findAll("button").find((b) => b.text().includes("+ Category"));
    expect(addCatBtn).toBeDefined();
    await addCatBtn!.trigger("click");
    await wrapper.find("#create-category-form input[placeholder*='WASH']").setValue("Medical");
    await wrapper.find("#create-category-form input[placeholder*='e.g. WASH']").setValue("MED");
    await wrapper.find("#create-category-form").trigger("submit");
    await flushPromises();
    expect(createCatSpy).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Medical", code: "MED" })
    );

    // 2. Create Item
    const addItemBtn = wrapper.findAll("button").find((b) => b.text().includes("+ New Item"));
    expect(addItemBtn).toBeDefined();
    await addItemBtn!.trigger("click");
    await wrapper.find("#create-item-form select").setValue("cat-1");
    await wrapper.find("#create-item-form input[placeholder*='MED-KIT']").setValue("KIT-01");
    await wrapper.find("#create-item-form input[placeholder*='First Aid']").setValue("Hygiene Kit");
    await wrapper.find("#create-item-form").trigger("submit");
    await flushPromises();
    expect(createItemSpy).toHaveBeenCalledWith(
      expect.objectContaining({ category_id: "cat-1", item_code: "KIT-01", name: "Hygiene Kit" })
    );

    // 3. Edit existing item
    const editBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Edit");
    await editBtn!.trigger("click");
    await flushPromises();
    await wrapper.find("#create-item-form").trigger("submit");
    await flushPromises();
    expect(updateItemSpy).toHaveBeenCalledWith(
      "item-1",
      expect.objectContaining({ name: "Water Filter Unit" })
    );

    // 4. Add Batch
    const batchBtn = wrapper.findAll("button").find((b) => b.text().trim() === "+ Batch");
    expect(batchBtn).toBeDefined();
    await batchBtn!.trigger("click");
    await wrapper.find("#add-batch-form input[type='text']").setValue("LOT-99");
    await wrapper.find("#add-batch-form").trigger("submit");
    await flushPromises();
    expect(createBatchSpy).toHaveBeenCalledWith(
      "item-1",
      expect.objectContaining({ batch_number: "LOT-99" })
    );

    // 5. Clicking the catalog row navigates to the dedicated item detail route
    const row = wrapper.find("tbody tr");
    expect(row.exists()).toBe(true);
    await row.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/inventory/items/item-1");
  });
});
