import { describe, it, expect, beforeAll } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import CreateVendorModal from "./CreateVendorModal.vue";
import type { Vendor } from "@/types/procurement";

describe("CreateVendorModal", () => {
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

  function makeVendor(): Vendor {
    return {
      id: "vendor-1",
      name: "Sahel Logistics",
      vendor_type: "services",
      tax_id: "TIN-001",
      country: "ET",
      contact_name: "Muna Ali",
      email: "muna@example.test",
      phone: "+251-555-0100",
      address: "Dolo",
      default_payment_terms: "Net 45",
      default_currency: "USD",
      verification_status: "verified",
      is_active: true,
      deactivation_reason: "",
      notes: "Preferred transporter",
      created_at: "2026-01-01T10:00:00Z",
      updated_at: "2026-01-02T10:00:00Z",
    };
  }

  it("does not open dialog when show is false", () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: false,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });
    expect((wrapper.find("dialog").element as HTMLDialogElement).open).toBe(false);
  });

  it("renders form fields and emits submit with payload", async () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });
    expect((wrapper.find("dialog").element as HTMLDialogElement).open).toBe(true);
    expect(wrapper.text()).toContain("New Vendor");

    const inputs = wrapper.findAll("input");
    await inputs[0].setValue("  Acme Relief Supplies  ");
    await inputs[1].setValue("TIN-123");
    await inputs[2].setValue("Net 60");
    await inputs[3].setValue("Amina Yusuf");
    await inputs[4].setValue("amina@example.test");
    await wrapper.find("select").setValue("services");

    await wrapper.find("form#create-vendor-form").trigger("submit.prevent");

    expect(wrapper.emitted("submit")).toHaveLength(1);
    expect(wrapper.emitted("submit")![0][0]).toEqual({
      name: "Acme Relief Supplies",
      vendor_type: "services",
      tax_id: "TIN-123",
      default_payment_terms: "Net 60",
      contact_name: "Amina Yusuf",
      email: "amina@example.test",
    });
  });

  it("disables and blocks submission when the vendor name is blank or whitespace", async () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });
    const nameInput = wrapper.find("input");
    const submitButton = wrapper.find('button[type="submit"]');

    expect(submitButton.attributes("disabled")).toBeDefined();
    await nameInput.setValue("   ");
    expect(submitButton.attributes("disabled")).toBeDefined();
    await wrapper.find("form#create-vendor-form").trigger("submit.prevent");

    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("prefills edit data and emits updated fields with a normalized currency", async () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        vendor: makeVendor(),
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("Edit Vendor");
    expect((wrapper.findAll("input")[0].element as HTMLInputElement).value).toBe("Sahel Logistics");
    expect((wrapper.findAll("select")[0].element as HTMLSelectElement).value).toBe("services");
    expect((wrapper.findAll("select")[1].element as HTMLSelectElement).value).toBe("verified");
    expect((wrapper.find("textarea").element as HTMLTextAreaElement).value).toBe("Preferred transporter");

    const inputs = wrapper.findAll("input");
    await inputs[0].setValue("  Sahel Transport  ");
    await inputs[1].setValue("TIN-002");
    await inputs[2].setValue("Net 30");
    await inputs[3].setValue("Ali Hassan");
    await inputs[4].setValue("ali@example.test");
    await inputs[5].setValue("eur");
    await inputs[6].setValue("+251-555-0123");
    await inputs[7].setValue("Mogadishu");
    await wrapper.findAll("select")[1].setValue("suspended");
    await wrapper.find("textarea").setValue("Updated vendor notes");
    await wrapper.find("form#create-vendor-form").trigger("submit.prevent");

    expect(wrapper.emitted("submit")![0][0]).toEqual({
      name: "Sahel Transport",
      vendor_type: "services",
      tax_id: "TIN-002",
      default_payment_terms: "Net 30",
      contact_name: "Ali Hassan",
      email: "ali@example.test",
      phone: "+251-555-0123",
      address: "Mogadishu",
      default_currency: "EUR",
      verification_status: "suspended",
      notes: "Updated vendor notes",
    });
  });

  it("resets create fields when the modal is reopened", async () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });
    await wrapper.find("input").setValue("Temporary Vendor");
    await wrapper.find("form#create-vendor-form").trigger("submit.prevent");
    await wrapper.setProps({ show: false });
    await wrapper.setProps({ show: true });

    const inputs = wrapper.findAll("input");
    expect((inputs[0].element as HTMLInputElement).value).toBe("");
    expect((inputs[2].element as HTMLInputElement).value).toBe("Net 30");
    expect((wrapper.find("select").element as HTMLSelectElement).value).toBe("goods");
  });

  it("shows field errors and disables submission while loading", () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        isLoading: true,
        errorMessage: "Vendor could not be saved.",
        fieldErrors: {
          name: "A vendor with this name already exists.",
          email: "Enter a valid contact email.",
        },
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("Vendor could not be saved.");
    expect(wrapper.text()).toContain("A vendor with this name already exists.");
    expect(wrapper.text()).toContain("Enter a valid contact email.");
    expect(wrapper.find('button[type="submit"]').attributes("disabled")).toBeDefined();
  });

  it("emits close event when close button is clicked", async () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        isLoading: false,
      },
      global: { plugins: [createPinia()] },
    });
    const closeBtn = wrapper.find("button.modal-close-btn");
    await closeBtn.trigger("click");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});
