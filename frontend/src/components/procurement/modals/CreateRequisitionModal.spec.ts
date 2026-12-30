import { beforeAll, describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import CreateRequisitionModal from "./CreateRequisitionModal.vue";
import type { PurchaseRequisition } from "@/types/procurement";

describe("CreateRequisitionModal.vue", () => {
  const requisition: PurchaseRequisition = {
    id: "req-1",
    requisition_number: "REQ-2026-001",
    title: "Clinic supplies",
    authorization_status: "draft",
    currency: "USD",
    total_estimated_cost: 150,
    requested_by: "user-1",
    approved_by: null,
    approved_at: null,
    created_at: "2026-05-01T10:00:00Z",
    item_count: 1,
    notes: "Urgent clinic restock",
    items: [
      {
        id: "req-item-1",
        description: "First Aid Kits",
        quantity: 3,
        unit: "kits",
        estimated_unit_price: 50,
        line_total: 150,
        program_id: null,
        activity_id: null,
        department_id: null,
        allocated_quantity: 0,
        outstanding_quantity: 3,
      },
    ],
  };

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

  it("creates a requisition with normalized fields and a calculated total", async () => {
    const wrapper = mount(CreateRequisitionModal, {
      props: {
        show: true,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("New Requisition");
    await wrapper.find('input[placeholder="e.g. Q1 Dormitory Food Supplies"]').setValue("  Clinic restock  ");
    await wrapper.find('input[placeholder="Item description"]').setValue("  First Aid Kits  ");
    await wrapper.find('input[placeholder="Qty"]').setValue("3");
    await wrapper.find('input[placeholder="Unit"]').setValue(" kits ");
    await wrapper.find('input[placeholder="Est. Price"]').setValue("50");
    await wrapper.find('input[maxlength="3"]').setValue("eur");
    await wrapper.find("textarea").setValue("  Replenish clinic inventory  ");

    expect(wrapper.text()).toContain("EUR 150.00");
    await wrapper.find("form#create-req-form").trigger("submit");

    expect(wrapper.emitted("submit")![0][0]).toEqual({
      title: "Clinic restock",
      currency: "EUR",
      notes: "Replenish clinic inventory",
      items: [{ description: "First Aid Kits", quantity: 3, unit: "kits", estimated_unit_price: 50 }],
    });
  });

  it("prefills an existing requisition and emits edited lines", async () => {
    const wrapper = mount(CreateRequisitionModal, {
      props: {
        show: true,
        requisition,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("Edit REQ-2026-001");
    expect(wrapper.find('input[placeholder="e.g. Q1 Dormitory Food Supplies"]').element).toHaveProperty(
      "value",
      "Clinic supplies"
    );
    expect(wrapper.find('input[placeholder="Item description"]').element).toHaveProperty("value", "First Aid Kits");
    expect(wrapper.find("textarea").element).toHaveProperty("value", "Urgent clinic restock");

    await wrapper.find('input[placeholder="e.g. Q1 Dormitory Food Supplies"]').setValue("  Clinic supplies v2  ");
    await wrapper.find('input[maxlength="3"]').setValue(" gbp ");
    await wrapper.find("textarea").setValue("  Updated justification  ");
    await wrapper.find("form#create-req-form").trigger("submit");

    expect(wrapper.emitted("submit")![0][0]).toEqual({
      title: "Clinic supplies v2",
      currency: "GBP",
      notes: "Updated justification",
      items: [{ description: "First Aid Kits", quantity: 3, unit: "kits", estimated_unit_price: 50 }],
    });
  });

  it("starts an edit with one blank line when the requisition has no items", async () => {
    const wrapper = mount(CreateRequisitionModal, {
      props: {
        show: true,
        requisition: { ...requisition, items: [] },
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.findAll('input[placeholder="Item description"]')).toHaveLength(1);
    expect(wrapper.find('input[placeholder="Item description"]').element).toHaveProperty("value", "");
    expect(wrapper.find('input[placeholder="Qty"]').element).toHaveProperty("value", "1");
  });

  it("adds and removes lines while keeping at least one line", async () => {
    const wrapper = mount(CreateRequisitionModal, {
      props: {
        show: true,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    await wrapper.findAll("button").find((button) => button.text() === "+ Add Item")!.trigger("click");
    expect(wrapper.findAll('input[placeholder="Item description"]')).toHaveLength(2);
    await wrapper.findAll("button").find((button) => button.text() === "✕")!.trigger("click");
    expect(wrapper.findAll('input[placeholder="Item description"]')).toHaveLength(1);
    expect(wrapper.findAll("button").some((button) => button.text() === "✕")).toBe(false);
  });

  it("resets create fields when reopened", async () => {
    const wrapper = mount(CreateRequisitionModal, {
      props: {
        show: false,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    await wrapper.setProps({ show: true });
    await wrapper.find('input[placeholder="e.g. Q1 Dormitory Food Supplies"]').setValue("Temporary");
    await wrapper.find("textarea").setValue("Temporary notes");
    await wrapper.find('input[placeholder="Item description"]').setValue("Temporary item");
    await wrapper.setProps({ show: false });
    await wrapper.setProps({ show: true });

    expect(wrapper.find('input[placeholder="e.g. Q1 Dormitory Food Supplies"]').element).toHaveProperty("value", "");
    expect(wrapper.find("textarea").element).toHaveProperty("value", "");
    expect(wrapper.find('input[placeholder="Item description"]').element).toHaveProperty("value", "");
    expect(wrapper.find('input[maxlength="3"]').element).toHaveProperty("value", "ETB");
  });

  it("shows field errors, prevents blank titles, and disables submission while loading", async () => {
    const wrapper = mount(CreateRequisitionModal, {
      props: {
        show: true,
        isLoading: true,
        errorMessage: "Requisition could not be saved.",
        fieldErrors: {
          title: "A title is required.",
          items: "At least one valid line item is required.",
        },
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("Requisition could not be saved.");
    expect(wrapper.text()).toContain("A title is required.");
    expect(wrapper.text()).toContain("At least one valid line item is required.");
    expect(wrapper.find('button[type="submit"]').attributes("disabled")).toBeDefined();

    await wrapper.setProps({ isLoading: false });
    await wrapper.find("form#create-req-form").trigger("submit");
    expect(wrapper.emitted("submit")).toBeUndefined();
  });
});
