import { describe, it, expect, beforeAll } from "vitest";
import { mount } from "@vue/test-utils";
import CreateVendorModal from "./CreateVendorModal.vue";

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

  it("does not open dialog when show is false", () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: false,
        isLoading: false,
      },
    });
    expect((wrapper.find("dialog").element as HTMLDialogElement).open).toBe(false);
  });

  it("renders form fields and emits submit with payload", async () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        isLoading: false,
      },
    });
    expect((wrapper.find("dialog").element as HTMLDialogElement).open).toBe(true);
    expect(wrapper.text()).toContain("New Vendor");

    // Fill in vendor name
    const inputs = wrapper.findAll("input");
    const nameInput = inputs[0]; // vendorName
    await nameInput.setValue("Acme Relief Supplies");

    // Submit form
    await wrapper.find("form#create-vendor-form").trigger("submit.prevent");

    expect(wrapper.emitted("submit")).toHaveLength(1);
    const emittedPayload = wrapper.emitted("submit")![0][0] as {
      name: string;
      vendor_type: string;
      default_payment_terms: string;
    };
    expect(emittedPayload.name).toBe("Acme Relief Supplies");
    expect(emittedPayload.vendor_type).toBe("goods");
    expect(emittedPayload.default_payment_terms).toBe("Net 30");
  });

  it("emits close event when close button is clicked", async () => {
    const wrapper = mount(CreateVendorModal, {
      props: {
        show: true,
        isLoading: false,
      },
    });
    const closeBtn = wrapper.find("button.modal-close-btn");
    await closeBtn.trigger("click");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});
