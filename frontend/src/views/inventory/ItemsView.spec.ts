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
      routes: [{ path: "/inventory/items", component: ItemsView }],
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
});
