import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import CreateBranchModal from "./modals/CreateBranchModal.vue";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

describe("CreateBranchModal.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("renders form fields when open", () => {
    const wrapper = mount(CreateBranchModal, {
      props: { open: true },
    });

    expect(wrapper.find("input#branch-name").exists()).toBe(true);
    expect(wrapper.find("input#branch-code").exists()).toBe(true);
  });

  it("emits create with correct payload on submit", async () => {
    const wrapper = mount(CreateBranchModal, {
      props: { open: true },
    });

    await wrapper.find("input#branch-name").setValue("Field Office South");
    await wrapper.find("input#branch-code").setValue("fo-s");
    await wrapper.find("form").trigger("submit");

    expect(wrapper.emitted("create")).toBeTruthy();
    const payload = wrapper.emitted("create")![0][0] as { name: string; code: string };
    expect(payload.name).toBe("Field Office South");
    expect(payload.code).toBe("FO-S"); // toUpperCase applied
  });

  it("does not emit create when name is empty", async () => {
    const wrapper = mount(CreateBranchModal, {
      props: { open: true },
    });

    await wrapper.find("input#branch-code").setValue("HQ");
    await wrapper.find("form").trigger("submit");

    expect(wrapper.emitted("create")).toBeFalsy();
  });

  it("emits close when Cancel button clicked", async () => {
    const wrapper = mount(CreateBranchModal, {
      props: { open: true },
    });

    await wrapper.find("button.btn-secondary").trigger("click");
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  it("renders errorMessage banner and inline fieldErrors", () => {
    const wrapper = mount(CreateBranchModal, {
      props: {
        open: true,
        errorMessage: "Branch validation failed.",
        fieldErrors: {
          name: "Branch name is required.",
          code: "Code already in use.",
        },
      },
    });

    expect(wrapper.find('.form-error-banner[role="alert"]').text()).toBe(
      "Branch validation failed."
    );
    const alerts = wrapper.findAll('p.form-error[role="alert"]').map((n) => n.text());
    expect(alerts).toContain("Branch name is required.");
    expect(alerts).toContain("Code already in use.");
    expect(wrapper.find("input#branch-name").classes()).toContain("border-error!");
    expect(wrapper.find("input#branch-code").classes()).toContain("border-error!");
  });
});
