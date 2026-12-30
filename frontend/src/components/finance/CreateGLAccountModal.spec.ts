import { describe, it, expect, beforeAll } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import CreateGLAccountModal from "./modals/CreateGLAccountModal.vue";

describe("CreateGLAccountModal", () => {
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

  it("renders modal form when open", () => {
    const wrapper = mount(CreateGLAccountModal, {
      props: {
        open: true,
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.text()).toContain("New Account");
    expect(wrapper.find("#acc-code").exists()).toBe(true);
    expect(wrapper.find("#acc-name").exists()).toBe(true);
    expect(wrapper.find("#acc-type").exists()).toBe(true);
  });

  it("emits create with form data on submit", async () => {
    const wrapper = mount(CreateGLAccountModal, {
      props: {
        open: true,
      },
      global: { plugins: [createPinia()] },
    });

    await wrapper.find("#acc-code").setValue("1400");
    await wrapper.find("#acc-name").setValue("Prepaid Expenses");
    await wrapper.find("#acc-type").setValue("asset");
    await wrapper.find("#acc-curr").setValue("USD");

    const form = wrapper.find("form");
    await form.trigger("submit.prevent");

    expect(wrapper.emitted("create")).toHaveLength(1);
    expect(wrapper.emitted("create")![0][0]).toEqual({
      code: "1400",
      name: "Prepaid Expenses",
      account_type: "asset",
      currency: "USD",
      description: "",
    });
  });

  it("emits close when cancel button is clicked", async () => {
    const wrapper = mount(CreateGLAccountModal, {
      props: {
        open: true,
      },
      global: { plugins: [createPinia()] },
    });

    const cancelBtn = wrapper.find("button.btn-secondary");
    await cancelBtn.trigger("click");

    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("renders errorMessage banner and inline fieldErrors", () => {
    const wrapper = mount(CreateGLAccountModal, {
      props: {
        open: true,
        errorMessage: "Validation failed.",
        fieldErrors: {
          code: "Account code already exists.",
          name: "Account name is required.",
        },
      },
      global: { plugins: [createPinia()] },
    });

    expect(wrapper.find('.form-error-banner[role="alert"]').text()).toBe("Validation failed.");
    const alerts = wrapper.findAll('p.form-error[role="alert"]').map((n) => n.text());
    expect(alerts).toContain("Account code already exists.");
    expect(alerts).toContain("Account name is required.");
    expect(wrapper.find("#acc-code").classes()).toContain("border-error!");
    expect(wrapper.find("#acc-name").classes()).toContain("border-error!");
  });
});
