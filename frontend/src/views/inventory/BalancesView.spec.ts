import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import BalancesView from "./BalancesView.vue";
import { useTenantStore } from "@/stores/tenant";
import { inventoryApi } from "@/api/modules/inventory";

describe("BalancesView.vue", () => {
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

  it("loads stock balances with alerts and triggers ledger reconciliation", async () => {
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
          name: "Dolo Depot",
          code: "WH-DOLO",
          warehouse_type: "regional_hub",
          branch_id: null,
          custodian_id: null,
          is_active: true,
          location_count: 1,
        },
      ],
    });
    vi.spyOn(inventoryApi, "getBalances").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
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
          batch_id: null,
          batch_number: null,
          expiry_date: null,
          quantity_on_hand: "24.00",
          quantity_reserved: "0.00",
          available_quantity: "24.00",
          reorder_threshold: "10.00",
          is_low_stock: false,
        },
      ],
    });
    vi.spyOn(inventoryApi, "getAlerts").mockResolvedValue({
      reorder_alerts: [],
      expiring_batches: [],
    });
    const reconcileSpy = vi.spyOn(inventoryApi, "getReconciliation").mockResolvedValue({
      total_balances_checked: 1,
      discrepancies_count: 0,
      is_healthy: true,
      discrepancies: [],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/inventory", component: BalancesView }],
    });
    await router.push("/inventory");
    await router.isReady();

    const wrapper = mount(BalancesView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Water Filter Unit");
    expect(wrapper.text()).toContain("24.00");

    const reconcileBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Reconcile Ledger"));
    expect(reconcileBtn).toBeDefined();
    await reconcileBtn!.trigger("click");
    await flushPromises();

    expect(reconcileSpy).toHaveBeenCalledTimes(1);
  });
});
