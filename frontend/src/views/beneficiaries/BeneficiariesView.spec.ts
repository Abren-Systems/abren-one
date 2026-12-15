import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import BeneficiariesView from "./BeneficiariesView.vue";
import RegisterBeneficiaryModal from "@/components/beneficiaries/modals/RegisterBeneficiaryModal.vue";
import EditBeneficiaryModal from "@/components/beneficiaries/modals/EditBeneficiaryModal.vue";
import { ApiError } from "@/api/client";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import type { BeneficiaryDetail, Beneficiary } from "@/types/beneficiary";

describe("BeneficiariesView.vue", () => {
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

  function setOwnerTenant() {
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

  function makeBeneficiary(): Beneficiary {
    return {
      id: "ben-1",
      organization_id: "org-1",
      beneficiary_type: "individual",
      identification_number: "",
      display_name: "Amina Hassan",
      status: "active",
      vulnerability_level: "high",
      is_active: true,
      first_name: "Amina",
      last_name: "Hassan",
      household_name: "",
      notes: "Priority nutrition support",
    };
  }

  function makeBeneficiaryDetail(): BeneficiaryDetail {
    return {
      id: "ben-1",
      organization_id: "org-1",
      beneficiary_type: "individual",
      identification_number: "",
      first_name: "Amina",
      last_name: "Hassan",
      household_name: "",
      display_name: "Amina Hassan",
      date_of_birth: null,
      gender: "unspecified",
      status: "active",
      vulnerability_level: "high",
      contact_phone: "+252-61-555-0100",
      contact_address: "Dolo Camp Block B",
      notes: "Priority nutrition support",
      is_active: true,
    };
  }

  function mockBeneficiaries() {
    vi.spyOn(beneficiariesApi, "getBeneficiaries").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [makeBeneficiary()],
    });
  }

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/beneficiaries", component: BeneficiariesView },
        { path: "/beneficiaries/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/beneficiaries");
    await router.isReady();
    const wrapper = mount(BeneficiariesView, { global: { plugins: [router] } });
    await flushPromises();
    return wrapper;
  }

  it("registers an individual beneficiary and closes the form on success", async () => {
    setOwnerTenant();
    mockBeneficiaries();
    const toastStore = useToastStore();
    const registerSpy = vi.spyOn(beneficiariesApi, "registerBeneficiary").mockResolvedValue({
      beneficiary_id: "ben-2",
    });
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Beneficiary"))!.trigger("click");
    const modal = wrapper.getComponent(RegisterBeneficiaryModal);
    await modal.find("#first-name").setValue("  Ladan ");
    await modal.find("#last-name").setValue(" Yusuf ");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(registerSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        beneficiary_type: "individual",
        first_name: "Ladan",
        last_name: "Yusuf",
        vulnerability_level: "medium",
      })
    );
    expect(wrapper.getComponent(RegisterBeneficiaryModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === 'Registered "Ladan Yusuf" successfully.')).toBe(true);
  });

  it("keeps the registration form open and shows API validation errors", async () => {
    setOwnerTenant();
    mockBeneficiaries();
    vi.spyOn(beneficiariesApi, "registerBeneficiary").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Beneficiary could not be registered.",
        details: [{ field: "identification_number", message: "This ID is already registered.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Beneficiary"))!.trigger("click");
    const modal = wrapper.getComponent(RegisterBeneficiaryModal);
    await modal.find("#first-name").setValue("Ladan");
    await modal.find("#last-name").setValue("Yusuf");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Beneficiary could not be registered.");
    expect(wrapper.text()).toContain("This ID is already registered.");
    expect(wrapper.getComponent(RegisterBeneficiaryModal).props("open")).toBe(true);
  });

  it("shows a clear error when beneficiary details cannot be loaded for editing", async () => {
    setOwnerTenant();
    mockBeneficiaries();
    vi.spyOn(beneficiariesApi, "getBeneficiary").mockRejectedValue(
      new Error("Beneficiary profile unavailable.")
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Beneficiary profile unavailable.");
    expect(wrapper.getComponent(EditBeneficiaryModal).props("open")).toBe(false);
  });

  it("loads beneficiary details and saves profile changes successfully", async () => {
    setOwnerTenant();
    mockBeneficiaries();
    vi.spyOn(beneficiariesApi, "getBeneficiary").mockResolvedValue(makeBeneficiaryDetail());
    const toastStore = useToastStore();
    const updateSpy = vi.spyOn(beneficiariesApi, "updateBeneficiary").mockResolvedValue({
      beneficiary_id: "ben-1",
      status: "active",
    });
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();
    const modal = wrapper.getComponent(EditBeneficiaryModal);
    expect(modal.props("open")).toBe(true);
    expect(modal.props("beneficiary")).toMatchObject({ id: "ben-1", display_name: "Amina Hassan" });
    await modal.find("#edit-ben-phone").setValue("+252-61-555-0111");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith(
      "ben-1",
      expect.objectContaining({ contact_phone: "+252-61-555-0111" })
    );
    expect(wrapper.getComponent(EditBeneficiaryModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Beneficiary profile updated successfully.")).toBe(
      true
    );
  });

  it("keeps the profile editor open and displays errors when an update fails", async () => {
    setOwnerTenant();
    mockBeneficiaries();
    vi.spyOn(beneficiariesApi, "getBeneficiary").mockResolvedValue(makeBeneficiaryDetail());
    vi.spyOn(beneficiariesApi, "updateBeneficiary").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Profile could not be updated.",
        details: [{ field: "contact_phone", message: "Enter a valid phone number.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();
    await wrapper.getComponent(EditBeneficiaryModal).find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Profile could not be updated.");
    expect(wrapper.text()).toContain("Enter a valid phone number.");
    expect(wrapper.getComponent(EditBeneficiaryModal).props("open")).toBe(true);
  });
});
