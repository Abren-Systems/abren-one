import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import MovementsView from "./MovementsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { inventoryApi } from "@/api/modules/inventory";

describe("MovementsView.vue", () => {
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

  it("loads stock ledger entries and opens TransactionDetailModal on click", async () => {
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
      count: 0,
      limit: 200,
      offset: 0,
      results: [],
    });
    vi.spyOn(inventoryApi, "getLedgerEntries").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "led-1",
          transaction_id: "txn-1",
          transaction_number: "TXN-2026-0001",
          transaction_type: "receipt_opening",
          transaction_date: "2026-06-01",
          item_id: "item-1",
          item_code: "WF-01",
          item_name: "Water Filter Unit",
          unit_of_measure: "each",
          warehouse_id: "wh-1",
          warehouse_name: "Dolo Depot",
          warehouse_code: "WH-DOLO",
          location_id: null,
          location_name: null,
          batch_id: null,
          batch_number: null,
          quantity: "50.00",
          unit_cost: "45.00",
          program_id: null,
          activity_id: null,
        },
      ],
    });
    const getTxnSpy = vi.spyOn(inventoryApi, "getTransactionDetail").mockResolvedValue({
      id: "txn-1",
      transaction_number: "TXN-2026-0001",
      transaction_type: "receipt_opening",
      status: "posted",
      transaction_date: "2026-06-01",
      source_warehouse_id: null,
      source_warehouse_name: null,
      destination_warehouse_id: "wh-1",
      destination_warehouse_name: "Dolo Depot",
      executed_by: "user-1",
      reference_document: "INIT-001",
      donor_name: "",
      notes: "Opening balance load",
      entries: [],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/inventory/movements", component: MovementsView }],
    });
    await router.push("/inventory/movements");
    await router.isReady();

    const wrapper = mount(MovementsView, { global: { plugins: [router] } });
    await flushPromises();

    const txnBtn = wrapper
      .findAll("tbody tr button")
      .find((b) => b.text().includes("TXN-2026-0001"));
    expect(txnBtn).toBeDefined();
    await txnBtn!.trigger("click");
    await flushPromises();

    expect(getTxnSpy).toHaveBeenCalledWith("txn-1");
    expect(wrapper.text()).toContain("Transaction TXN-2026-0001");
    expect(wrapper.text()).toContain("INIT-001");
    expect(wrapper.text()).toContain("Dolo Depot");
  });
});
