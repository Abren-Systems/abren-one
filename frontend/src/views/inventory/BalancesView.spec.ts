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
      count: 1,
      limit: 200,
      offset: 0,
      results: [
        {
          id: "item-1",
          item_code: "WF-01",
          name: "Water Filter Unit",
          category_id: "cat-1",
          category_name: "WASH",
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
    expect(wrapper.text()).toContain("Reconciled");
    expect(wrapper.text()).toContain("1 balances checked");

    await wrapper.find("button[aria-label='Dismiss stock reconciliation report']").trigger("click");
    expect(wrapper.find("[aria-label='Stock reconciliation report']").exists()).toBe(false);
  });

  it("renders reconciliation discrepancies table when drift is detected", async () => {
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

    vi.spyOn(inventoryApi, "getCategories").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue({ count: 0, limit: 200, offset: 0, results: [] });
    vi.spyOn(inventoryApi, "getWarehouses").mockResolvedValue({ count: 0, limit: 200, offset: 0, results: [] });
    vi.spyOn(inventoryApi, "getBalances").mockResolvedValue({ count: 0, limit: 25, offset: 0, results: [] });
    vi.spyOn(inventoryApi, "getAlerts").mockResolvedValue({ reorder_alerts: [], expiring_batches: [] });
    vi.spyOn(inventoryApi, "getReconciliation").mockResolvedValue({
      total_balances_checked: 2,
      discrepancies_count: 1,
      is_healthy: false,
      discrepancies: [
        {
          warehouse_id: "wh-1",
          warehouse_name: "Dolo Depot",
          item_id: "item-1",
          item_name: "Water Filter Unit",
          location_id: null,
          batch_id: null,
          materialized_quantity: "30.00",
          ledger_sum_quantity: "24.00",
          difference: "6.00",
        },
      ],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/inventory", component: BalancesView }],
    });
    await router.push("/inventory");
    await router.isReady();
    const wrapper = mount(BalancesView, { global: { plugins: [router] } });
    await flushPromises();

    await wrapper.findAll("button").find((b) => b.text().includes("Reconcile Ledger"))!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Discrepancies Found");
    expect(wrapper.text()).toContain("Dolo Depot");
    expect(wrapper.text()).toContain("Water Filter Unit");
    expect(wrapper.text()).toContain("30.00");
    expect(wrapper.text()).toContain("24.00");
    expect(wrapper.text()).toContain("6.00");
  });

  it("submits opening stock and GRN intake modals from BalancesView", async () => {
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
      count: 1,
      limit: 200,
      offset: 0,
      results: [
        {
          id: "item-1",
          item_code: "WF-01",
          name: "Water Filter Unit",
          category_id: "cat-1",
          category_name: "WASH",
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
      count: 0,
      limit: 25,
      offset: 0,
      results: [],
    });
    vi.spyOn(inventoryApi, "getAlerts").mockResolvedValue({
      reorder_alerts: [],
      expiring_batches: [],
    });
    vi.spyOn(inventoryApi, "getPendingGrns").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          grn_id: "grn-1",
          receipt_number: "GRN-2026-01",
          received_date: "2026-06-01",
          purchase_order_id: "po-1",
          purchase_order_number: "PO-2026-01",
          vendor_name: "Sahel Medical",
          total_items: 1,
          items: [
            {
              grn_item_id: "grni-1",
              po_item_id: "poi-1",
              description: "Water Filter Unit",
              quantity_received: "10.00",
              quantity_accepted: "10.00",
              quantity_already_received: "0.00",
              quantity_remaining: "10.00",
              unit: "each",
              unit_price: "50.00",
            },
          ],
        },
      ],
    });
    const postMovementSpy = vi.spyOn(inventoryApi, "postMovement").mockResolvedValue({
      transaction_id: "txn-open-1",
    });
    const postGrnSpy = vi.spyOn(inventoryApi, "postGrnIntake").mockResolvedValue({
      transaction_id: "txn-grn-1",
      transaction_number: "TXN-GRN-1",
      goods_receipt_id: "grn-1",
      goods_receipt_number: "GRN-2026-01",
      purchase_order_id: "po-1",
      purchase_order_number: "PO-2026-01",
      total_lines: 1,
      total_quantity: "10.00",
      destination_warehouse_id: "wh-1",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/inventory", component: BalancesView }],
    });
    await router.push("/inventory");
    await router.isReady();

    const wrapper = mount(BalancesView, { global: { plugins: [router] } });
    await flushPromises();

    // Open and submit Opening Stock modal
    const openingBtn = wrapper.findAll("button").find((b) => b.text().includes("+ Opening Stock"));
    expect(openingBtn).toBeDefined();
    await openingBtn!.trigger("click");
    await flushPromises();
    await wrapper.find("#movement-form").trigger("submit");
    await flushPromises();
    expect(postMovementSpy).toHaveBeenCalledWith(
      "receipt-opening",
      expect.objectContaining({ warehouse_id: "wh-1" })
    );

    // Open and submit Receive GRN modal
    const grnBtn = wrapper.findAll("button").find((b) => b.text().includes("Receive GRN"));
    expect(grnBtn).toBeDefined();
    await grnBtn!.trigger("click");
    await flushPromises();

    const receiveSelect = wrapper.find("select[aria-label='Pending Goods Receipt'], dialog[open] select");
    expect(receiveSelect.exists()).toBe(true);
    await receiveSelect.setValue("grn-1");
    await wrapper.find("dialog[open] select").setValue("grn-1");
    const whSelect = wrapper.findAll("dialog[open] select").at(1);
    if (whSelect) await whSelect.setValue("wh-1");
    await wrapper.find("dialog[open] form").trigger("submit");
    await flushPromises();
    expect(postGrnSpy).toHaveBeenCalledWith(
      expect.objectContaining({ goods_receipt_id: "grn-1", warehouse_id: "wh-1" })
    );
  });
});
