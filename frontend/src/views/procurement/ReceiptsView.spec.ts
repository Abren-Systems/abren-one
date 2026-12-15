import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import ReceiptsView from "./ReceiptsView.vue";
import GoodsReceiptDetailModal from "@/components/procurement/modals/GoodsReceiptDetailModal.vue";
import InspectGoodsReceiptModal from "@/components/procurement/modals/InspectGoodsReceiptModal.vue";
import { ApiError } from "@/api/client";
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
        base_currency: "ETB",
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

  function makeSummaryGrn(): GoodsReceiptSummary {
    return {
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
  }

  function makeFullGrn(summary = makeSummaryGrn()): GoodsReceiptNote {
    return {
      ...summary,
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
  }

  function mockReceiptList(summary = makeSummaryGrn()) {
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [summary],
    });
  }

  async function mountReceipts() {
    const router = makeRouter();
    await router.push("/procurement/receipts");
    await router.isReady();
    const wrapper = mount(ReceiptsView, { global: { plugins: [router] } });
    await flushPromises();
    return wrapper;
  }

  it("loads GRN detail on Inspect & Reconcile and submits inspection", async () => {
    setupOwnerTenant();
    mockReceiptList();
    const getGrnSpy = vi.spyOn(procurementApi, "getGoodsReceipt").mockResolvedValue(makeFullGrn());
    const inspectSpy = vi.spyOn(procurementApi, "inspectGoodsReceipt").mockResolvedValue({
      receipt_id: "grn-1",
      receipt_number: "GRN-2026-001",
      is_fully_inspected: true,
      has_rejections: false,
    });

    const wrapper = await mountReceipts();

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

  it("shows a clear error when the receipt list cannot be loaded", async () => {
    setupOwnerTenant();
    vi.spyOn(procurementApi, "getGoodsReceipts").mockRejectedValue(new Error("Receipt service unavailable."));

    const wrapper = await mountReceipts();

    expect(wrapper.text()).toContain("Receipt service unavailable.");
  });

  it("keeps the inspection form open and shows API validation errors", async () => {
    setupOwnerTenant();
    mockReceiptList();
    vi.spyOn(procurementApi, "getGoodsReceipt").mockResolvedValue(makeFullGrn());
    vi.spyOn(procurementApi, "inspectGoodsReceipt").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Inspection could not be finalized.",
        details: [{ field: "inspections", message: "Accepted and rejected quantities must match received.", code: "invalid" }],
      })
    );
    const wrapper = await mountReceipts();

    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Inspect & Reconcile")!
      .trigger("click");
    await flushPromises();
    await wrapper.find("form#inspect-grn-form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Inspection could not be finalized.");
    expect(wrapper.text()).toContain("Accepted and rejected quantities must match received.");
    expect(wrapper.getComponent(InspectGoodsReceiptModal).props("show")).toBe(true);
  });

  it("opens receipt details using the summary record if detail loading fails", async () => {
    setupOwnerTenant();
    mockReceiptList();
    vi.spyOn(procurementApi, "getGoodsReceipt").mockRejectedValue(new Error("Receipt detail unavailable."));
    const wrapper = await mountReceipts();

    await wrapper
      .findAll("button")
      .find((button) => button.text().includes("GRN-2026-001"))!
      .trigger("click");
    await flushPromises();

    expect(wrapper.getComponent(GoodsReceiptDetailModal).props("show")).toBe(true);
    expect(wrapper.text()).toContain("No Line Items");
  });

  it("shows the full receipt details when opened from its summary row", async () => {
    setupOwnerTenant();
    mockReceiptList();
    vi.spyOn(procurementApi, "getGoodsReceipt").mockResolvedValue(makeFullGrn());
    const wrapper = await mountReceipts();

    await wrapper
      .findAll("button")
      .find((button) => button.text().includes("GRN-2026-001"))!
      .trigger("click");
    await flushPromises();

    expect(wrapper.getComponent(GoodsReceiptDetailModal).props("show")).toBe(true);
    expect(wrapper.text()).toContain("Water Filter Unit");
  });
});
