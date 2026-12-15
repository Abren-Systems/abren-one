import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import GoodsReceiptDetailModal from "./GoodsReceiptDetailModal.vue";
import { useTenantStore } from "@/stores/tenant";
import type { GoodsReceiptNote } from "@/types/procurement";

const mockGrn: GoodsReceiptNote = {
  id: "grn-1",
  receipt_number: "GRN-2026-001",
  purchase_order_id: "po-1",
  order_number: "PO-2026-001",
  receipt_type: "goods",
  received_date: "2026-06-10",
  received_by: "user-1",
  inspection_notes: "Boxes intact",
  is_correction: false,
  is_fully_inspected: false,
  has_rejections: false,
  item_count: 1,
  items: [
    {
      id: "grni-1",
      po_item_id: "poi-1",
      description: "Clean Water Filters",
      quantity_received: "50.00",
      quantity_accepted: "0.00",
      quantity_rejected: "0.00",
      is_inspected: false,
      rejection_reason: "",
    },
  ],
};

describe("GoodsReceiptDetailModal", () => {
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

  let pinia: Pinia;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  it("renders receipt metadata, line items, and Inspect action when pending", async () => {
    const tenant = useTenantStore();
    tenant.organizations = [
      {
        organization_id: "org-1",
        name: "Org",
        slug: "org",
        role: "staff",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenant.selectOrganization("org-1");

    const wrapper = mount(GoodsReceiptDetailModal, {
      props: { show: true, grn: mockGrn },
      global: { plugins: [pinia] },
    });

    expect(wrapper.text()).toContain("Receipt GRN-2026-001");
    expect(wrapper.text()).toContain("PO-2026-001");
    expect(wrapper.text()).toContain("Clean Water Filters");
    expect(wrapper.text()).toContain("Boxes intact");

    const inspectBtn = wrapper.find("button.btn-primary");
    expect(inspectBtn.text()).toBe("Inspect & Reconcile");
    await inspectBtn.trigger("click");
    expect(wrapper.emitted("inspect")?.[0]).toEqual([mockGrn]);
  });

  it("shows a partial-inspection status and hides inspection after reconciliation", () => {
    const tenant = useTenantStore();
    tenant.organizations = [
      {
        organization_id: "org-1",
        name: "Org",
        slug: "org",
        role: "staff",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenant.selectOrganization("org-1");

    const wrapper = mount(GoodsReceiptDetailModal, {
      props: {
        show: true,
        grn: { ...mockGrn, is_fully_inspected: true, has_rejections: true },
      },
      global: { plugins: [pinia] },
    });

    expect(wrapper.text()).toContain("Partial");
    expect(wrapper.text()).not.toContain("Inspect & Reconcile");
  });

  it("shows an empty state and fallback values when receipt details have no items", () => {
    const wrapper = mount(GoodsReceiptDetailModal, {
      props: {
        show: true,
        grn: {
          ...mockGrn,
          purchase_order_id: "",
          order_number: "",
          inspection_notes: "",
          items: [],
        },
      },
      global: { plugins: [pinia] },
    });

    expect(wrapper.text()).toContain("Purchase Order—");
    expect(wrapper.text()).toContain("No Line Items");
    expect(wrapper.text()).toContain("No line items recorded on this goods receipt.");
    expect(wrapper.find("a").exists()).toBe(false);
  });

  it("navigates to the linked order and emits close", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/receipts", component: { template: "<div />" } },
        { path: "/procurement/orders/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/procurement/receipts");
    await router.isReady();
    const wrapper = mount(GoodsReceiptDetailModal, {
      props: { show: true, grn: mockGrn },
      global: { plugins: [pinia, router] },
    });

    await wrapper.find("a[href='/procurement/orders/po-1']").trigger("click");
    await flushPromises();

    expect(wrapper.emitted("close")).toHaveLength(1);
    expect(router.currentRoute.value.path).toBe("/procurement/orders/po-1");
  });

  it("hides the order link when requested and emits close from the dialog button", async () => {
    const wrapper = mount(GoodsReceiptDetailModal, {
      props: { show: true, grn: mockGrn, hideOrderLink: true },
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("a[href='/procurement/orders/po-1']").exists()).toBe(false);
    expect(wrapper.text()).toContain("PO-2026-001");

    await wrapper.findAll("button").find((button) => button.text() === "Close")!.trigger("click");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("does not show inspection actions without an active organization", () => {
    const wrapper = mount(GoodsReceiptDetailModal, {
      props: { show: true, grn: mockGrn },
      global: { plugins: [pinia] },
    });

    expect(wrapper.text()).not.toContain("Inspect & Reconcile");
  });
});
