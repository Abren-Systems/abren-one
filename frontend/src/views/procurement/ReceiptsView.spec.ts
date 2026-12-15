import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import ReceiptsView from "./ReceiptsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { procurementApi } from "@/api/modules/procurement";
import type { GoodsReceiptNote, GoodsReceiptSummary } from "@/types/procurement";

describe("ReceiptsView.vue", () => {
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

  function setupOwnerTenant() {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
      },
    ];
    tenantStore.selectOrganization("org-1");
  }

  function makeRouter() {
    return createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/procurement/receipts", component: ReceiptsView }],
    });
  }

  it("loads GRN detail on Inspect & Reconcile and submits inspection", async () => {
    setupOwnerTenant();

    const summaryGrn: GoodsReceiptSummary = {
      id: "grn-1",
      receipt_number: "GRN-2026-001",
      purchase_order_id: "po-1",
      order_number: "PO-2026-001",
      receipt_type: "goods",
      received_date: "2026-05-10",
      received_by: "user-1",
      is_correction: false,
      is_fully_inspected: false,
      has_rejections: false,
      item_count: 1,
    };

    const fullGrn: GoodsReceiptNote = {
      ...summaryGrn,
      inspection_notes: "",
      corrects_id: null,
      created_at: "2026-05-10T10:00:00Z",
      updated_at: "2026-05-10T10:00:00Z",
      items: [
        {
          id: "grni-1",
          po_item_id: "poi-1",
          description: "Water Filter Unit",
          quantity_received: 10,
          quantity_accepted: 0,
          quantity_rejected: 0,
          rejection_reason: "",
          is_inspected: false,
        },
      ],
    };

    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [summaryGrn],
    });
    const getGrnSpy = vi.spyOn(procurementApi, "getGoodsReceipt").mockResolvedValue(fullGrn);
    const inspectSpy = vi.spyOn(procurementApi, "inspectGoodsReceipt").mockResolvedValue({
      receipt_id: "grn-1",
      receipt_number: "GRN-2026-001",
      is_fully_inspected: true,
      has_rejections: false,
    });

    const router = makeRouter();
    await router.push("/procurement/receipts");
    await router.isReady();

    const wrapper = mount(ReceiptsView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    // Receipt number trigger should be a semantic button rather than an <a href="#">
    const receiptBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("GRN-2026-001"));
    expect(receiptBtn).toBeDefined();

    const inspectBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Inspect & Reconcile"));
    expect(inspectBtn).toBeDefined();
    await inspectBtn!.trigger("click");
    await flushPromises();

    expect(getGrnSpy).toHaveBeenCalledWith("grn-1");
    expect(wrapper.text()).toContain("Water Filter Unit");

    await wrapper.find("form#inspect-grn-form").trigger("submit.prevent");
    await flushPromises();

    expect(inspectSpy).toHaveBeenCalledWith("grn-1", {
      inspections: [
        {
          grn_item_id: "grni-1",
          quantity_accepted: 10,
          quantity_rejected: 0,
          rejection_reason: undefined,
        },
      ],
    });
  });
});
