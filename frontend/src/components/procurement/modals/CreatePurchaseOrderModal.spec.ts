import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import AsyncLookupSelect from "@/components/common/AsyncLookupSelect.vue";
import CreatePurchaseOrderModal from "./CreatePurchaseOrderModal.vue";
import { procurementApi } from "@/api/modules/procurement";
import type { PurchaseOrder, PurchaseRequisition, Vendor } from "@/types/procurement";

describe("CreatePurchaseOrderModal.vue", () => {
  const vendor: Vendor = {
    id: "vendor-1",
    name: "Sahel Logistics",
    vendor_type: "goods",
    tax_id: "TIN-001",
    country: "ET",
    contact_name: "Muna Ali",
    email: "muna@example.test",
    is_active: true,
    verification_status: "verified",
    default_currency: "USD",
  };

  const approvedRequisition: PurchaseRequisition = {
    id: "req-1",
    requisition_number: "REQ-2026-001",
    title: "Clinic supplies",
    authorization_status: "approved",
    currency: "USD",
    total_estimated_cost: 1200,
    requested_by: "user-1",
    approved_by: "user-2",
    approved_at: "2026-05-01T10:00:00Z",
    created_at: "2026-04-30T10:00:00Z",
    item_count: 1,
  };

  const submittedRequisition: PurchaseRequisition = {
    ...approvedRequisition,
    id: "req-2",
    requisition_number: "REQ-2026-002",
    authorization_status: "submitted",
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

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function makeOrder(): PurchaseOrder {
    return {
      id: "po-1",
      order_number: "PO-2026-001",
      vendor_id: vendor.id,
      vendor_name: vendor.name,
      requisition_id: approvedRequisition.id,
      requisition_number: approvedRequisition.requisition_number,
      status: "draft",
      currency: "USD",
      total_amount: 1200,
      payment_terms: "Net 30",
      issued_at: null,
      created_at: "2026-05-02T10:00:00Z",
      item_count: 1,
      expected_delivery_date: "2026-06-15",
      delivery_address: "Dolo Depot",
      notes: "Urgent delivery",
      items: [
        {
          id: "poi-1",
          description: "Water Filter Unit",
          quantity: 10,
          unit: "each",
          unit_price: 120,
          line_total: 1200,
          quantity_received: 0,
          quantity_accepted: 0,
          quantity_outstanding: 10,
        },
      ],
    };
  }

  it("initializes defaults and submits normalized draft order details and line items", async () => {
    const wrapper = mount(CreatePurchaseOrderModal, {
      props: {
        show: true,
        vendors: [vendor],
        requisitions: [approvedRequisition, submittedRequisition],
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("New Purchase Order");
    const lookups = wrapper.findAllComponents(AsyncLookupSelect);
    expect(lookups[0].props("modelValue")).toBe(vendor.id);
    expect(lookups[1].findAll("option").map((option) => option.text())).toContain(
      "REQ-2026-001 - Clinic supplies"
    );
    expect(lookups[1].findAll("option").map((option) => option.text())).not.toContain(
      "REQ-2026-002 - Clinic supplies"
    );

    await lookups[1].find("select").setValue(approvedRequisition.id);
    await wrapper.find('input[placeholder="Description"]').setValue("  Water filters  ");
    await wrapper.find('input[placeholder="Qty"]').setValue("10");
    await wrapper.find('input[placeholder="Unit"]').setValue(" each ");
    await wrapper.find('input[placeholder="Unit Price"]').setValue("12.5");
    await wrapper.find('input[maxlength="3"]').setValue("eur");
    await wrapper.find('input[type="date"]').setValue("2026-08-15");
    await wrapper.find('input[placeholder="Warehouse / Branch Address"]').setValue("  Dolo Depot  ");
    await wrapper.find("textarea").setValue("  Handle with care  ");
    await wrapper.find("form#create-po-form").trigger("submit");

    expect(wrapper.emitted("submit")![0][0]).toEqual({
      vendor_id: vendor.id,
      requisition_id: approvedRequisition.id,
      currency: "EUR",
      expected_delivery_date: "2026-08-15",
      delivery_address: "Dolo Depot",
      notes: "Handle with care",
      items: [{ description: "Water filters", quantity: 10, unit: "each", unit_price: 12.5 }],
    });
  });

  it("prefills an edit order and emits updates without a requisition field", async () => {
    const order = makeOrder();
    const wrapper = mount(CreatePurchaseOrderModal, {
      props: {
        show: true,
        vendors: [vendor],
        requisitions: [approvedRequisition],
        order,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("Edit Draft PO-2026-001");
    expect(wrapper.findAllComponents(AsyncLookupSelect)).toHaveLength(1);
    expect(wrapper.find('input[placeholder="Description"]').element).toHaveProperty("value", "Water Filter Unit");
    expect(wrapper.find("textarea").element).toHaveProperty("value", "Urgent delivery");

    await wrapper.find('input[maxlength="3"]').setValue(" gbp ");
    await wrapper.find("textarea").setValue("  Updated delivery instructions  ");
    await wrapper.find("form#create-po-form").trigger("submit");

    expect(wrapper.emitted("submit")![0][0]).toEqual({
      vendor_id: vendor.id,
      currency: "GBP",
      expected_delivery_date: "2026-06-15",
      delivery_address: "Dolo Depot",
      notes: "Updated delivery instructions",
      items: [{ description: "Water Filter Unit", quantity: 10, unit: "each", unit_price: 120 }],
    });
  });

  it("adds and removes lines but does not allow removing the final line", async () => {
    const wrapper = mount(CreatePurchaseOrderModal, {
      props: {
        show: true,
        vendors: [vendor],
        requisitions: [],
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    await wrapper.findAll("button").find((button) => button.text() === "+ Add Item")!.trigger("click");
    expect(wrapper.findAll('input[placeholder="Description"]')).toHaveLength(2);
    await wrapper.findAll("button").find((button) => button.text() === "✕")!.trigger("click");
    expect(wrapper.findAll('input[placeholder="Description"]')).toHaveLength(1);
    expect(wrapper.findAll("button").some((button) => button.text() === "✕")).toBe(false);
  });

  it("resets the new-order form when reopened", async () => {
    const wrapper = mount(CreatePurchaseOrderModal, {
      props: {
        show: false,
        vendors: [vendor],
        requisitions: [approvedRequisition],
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    await wrapper.setProps({ show: true });
    await wrapper.find('input[placeholder="Description"]').setValue("Temporary line");
    await wrapper.find("textarea").setValue("Temporary notes");
    await wrapper.setProps({ show: false });
    await wrapper.setProps({ show: true });

    expect(wrapper.findAll('input[placeholder="Description"]')).toHaveLength(1);
    expect(wrapper.find('input[placeholder="Description"]').element).toHaveProperty("value", "");
    expect(wrapper.find("textarea").element).toHaveProperty("value", "");
    expect(wrapper.findAllComponents(AsyncLookupSelect)[0].props("modelValue")).toBe(vendor.id);
  });

  it("does not submit without a vendor and displays API field errors", async () => {
    const wrapper = mount(CreatePurchaseOrderModal, {
      props: {
        show: true,
        vendors: [],
        requisitions: [],
        isLoading: true,
        errorMessage: "Purchase order could not be saved.",
        fieldErrors: {
          vendor_id: "Select a supplier.",
          items: "At least one valid line item is required.",
          notes: "Notes exceed the allowed length.",
        },
      },
      global: { plugins: [createPinia()] },
    });

    await wrapper.find("form#create-po-form").trigger("submit");

    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(wrapper.text()).toContain("Purchase order could not be saved.");
    expect(wrapper.text()).toContain("Select a supplier.");
    expect(wrapper.text()).toContain("At least one valid line item is required.");
    expect(wrapper.text()).toContain("Notes exceed the allowed length.");
    expect(wrapper.find('button[type="submit"]').attributes("disabled")).toBeDefined();
  });

  it("searches remote vendors and only approved requisitions", async () => {
    vi.useFakeTimers();
    const getVendorsSpy = vi.spyOn(procurementApi, "getVendors").mockResolvedValue({
      count: 1,
      limit: 50,
      offset: 0,
      results: [vendor],
    });
    const getRequisitionsSpy = vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue({
      count: 1,
      limit: 50,
      offset: 0,
      results: [approvedRequisition],
    });
    const wrapper = mount(CreatePurchaseOrderModal, {
      props: {
        show: true,
        vendors: [vendor],
        requisitions: [approvedRequisition],
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    const searches = wrapper.findAll('input[type="search"]');
    await searches[0].setValue("  Sahel  ");
    vi.advanceTimersByTime(300);
    await flushPromises();
    await searches[1].setValue("Clinic");
    vi.advanceTimersByTime(300);
    await flushPromises();

    expect(getVendorsSpy).toHaveBeenCalledWith({ search: "Sahel", limit: 50 });
    expect(getRequisitionsSpy).toHaveBeenCalledWith({
      authorization_status: "approved",
      search: "Clinic",
      limit: 50,
    });
  });
});
