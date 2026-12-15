import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import BeneficiaryDetailView from "./BeneficiaryDetailView.vue";
import RecordDeliveryModal from "@/components/beneficiaries/modals/RecordDeliveryModal.vue";
import EditBeneficiaryModal from "@/components/beneficiaries/modals/EditBeneficiaryModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import type { BeneficiaryDetail } from "@/types/beneficiary";

describe("BeneficiaryDetailView.vue", () => {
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

  function makeBeneficiary(): BeneficiaryDetail {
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
      gender: "",
      status: "active",
      vulnerability_level: "high",
      contact_phone: "+252-61-555-0100",
      contact_address: "Dolo Camp Block B",
      notes: "Priority nutrition support",
      is_active: true,
    };
  }

  function mockBeneficiaryDetail(beneficiary: BeneficiaryDetail = makeBeneficiary()) {
    vi.spyOn(beneficiariesApi, "getBeneficiary").mockResolvedValue(beneficiary);
    vi.spyOn(beneficiariesApi, "getDeliveries").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
  }

  async function mountDetail() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/beneficiaries", component: { template: "<div />" } },
        { path: "/beneficiaries/:id", component: BeneficiaryDetailView },
      ],
    });
    await router.push("/beneficiaries/ben-1");
    await router.isReady();
    const wrapper = mount(BeneficiaryDetailView, { global: { plugins: [router] } });
    await flushPromises();
    return wrapper;
  }

  it("loads beneficiary profile and service delivery history", async () => {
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

    vi.spyOn(beneficiariesApi, "getBeneficiary").mockResolvedValue({
      id: "ben-1",
      organization_id: "org-1",
      beneficiary_type: "individual",
      identification_number: "",
      first_name: "Amina",
      last_name: "Hassan",
      household_name: "",
      display_name: "Amina Hassan",
      date_of_birth: null,
      gender: "",
      status: "active",
      vulnerability_level: "high",
      contact_phone: "+252-61-555-0100",
      contact_address: "Dolo Camp Block B",
      notes: "Priority nutrition support",
      is_active: true,
    });

    vi.spyOn(beneficiariesApi, "getDeliveries").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "del-1",
          organization_id: "org-1",
          beneficiary_id: "ben-1",
          beneficiary_name: "Amina Hassan",
          service_type: "food_aid",
          status: "completed",
          delivery_date: "2026-05-10",
          quantity: "20.00",
          unit: "kg",
          program_id: null,
          activity_id: null,
        },
      ],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/beneficiaries", component: { template: "<div />" } },
        { path: "/beneficiaries/:id", component: BeneficiaryDetailView },
      ],
    });
    await router.push("/beneficiaries/ben-1");
    await router.isReady();

    const wrapper = mount(BeneficiaryDetailView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Amina Hassan");
    expect(wrapper.text()).toContain("Priority nutrition support");
    const delTab = wrapper.findAll("button").find((b) => b.text().includes("Deliveries"));
    await delTab!.trigger("click");
    expect(wrapper.text()).toContain("20.00 kg");
  });

  it("keeps the profile available and shows an empty state when delivery history fails to load", async () => {
    setOwnerTenant();
    vi.spyOn(beneficiariesApi, "getBeneficiary").mockResolvedValue(makeBeneficiary());
    vi.spyOn(beneficiariesApi, "getDeliveries").mockRejectedValue(new Error("Delivery service unavailable."));
    const wrapper = await mountDetail();

    expect(wrapper.text()).toContain("Amina Hassan");
    expect(wrapper.text()).toContain("Priority nutrition support");
    await wrapper.findAll("button").find((button) => button.text().includes("Deliveries"))!.trigger("click");

    expect(wrapper.text()).toContain("No Deliveries Recorded");
  });

  it("keeps the delivery form open and shows API validation errors", async () => {
    setOwnerTenant();
    mockBeneficiaryDetail();
    vi.spyOn(beneficiariesApi, "recordDelivery").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Delivery could not be recorded.",
        details: [{ field: "quantity", message: "Quantity exceeds the approved allocation.", code: "invalid" }],
      })
    );
    const wrapper = await mountDetail();

    await wrapper.findAll("button").find((button) => button.text().includes("Record Delivery"))!.trigger("click");
    const modal = wrapper.getComponent(RecordDeliveryModal);
    expect(modal.props("open")).toBe(true);
    modal.vm.$emit("create", {
      beneficiary_id: "ben-1",
      service_type: "food_aid",
      delivery_date: "2026-06-10",
      quantity: 20,
      unit: "kg",
      notes: "",
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Delivery could not be recorded.");
    expect(wrapper.text()).toContain("Quantity exceeds the approved allocation.");
    expect(wrapper.getComponent(RecordDeliveryModal).props("open")).toBe(true);
  });

  it("records delivery successfully, closes the form, and reloads the profile", async () => {
    setOwnerTenant();
    mockBeneficiaryDetail();
    const toastStore = useToastStore();
    const recordSpy = vi.spyOn(beneficiariesApi, "recordDelivery").mockResolvedValue({ delivery_id: "del-2" });
    const getBeneficiarySpy = vi.spyOn(beneficiariesApi, "getBeneficiary");
    const wrapper = await mountDetail();

    await wrapper.findAll("button").find((button) => button.text().includes("Record Delivery"))!.trigger("click");
    wrapper.getComponent(RecordDeliveryModal).vm.$emit("create", {
      beneficiary_id: "ben-1",
      service_type: "food_aid",
      delivery_date: "2026-06-10",
      quantity: 20,
      unit: "kg",
      notes: "",
    });
    await flushPromises();

    expect(recordSpy).toHaveBeenCalledWith({
      beneficiary_id: "ben-1",
      service_type: "food_aid",
      delivery_date: "2026-06-10",
      quantity: 20,
      unit: "kg",
      notes: "",
    });
    expect(wrapper.getComponent(RecordDeliveryModal).props("open")).toBe(false);
    expect(getBeneficiarySpy).toHaveBeenCalledTimes(2);
    expect(toastStore.toasts.some((toast) => toast.message === "Service delivery recorded successfully.")).toBe(true);
  });

  it("keeps the profile editor open and reports errors when an update fails", async () => {
    setOwnerTenant();
    mockBeneficiaryDetail();
    vi.spyOn(beneficiariesApi, "updateBeneficiary").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Profile could not be updated.",
        details: [{ field: "contact_phone", message: "Enter a valid phone number.", code: "invalid" }],
      })
    );
    const wrapper = await mountDetail();

    await wrapper.findAll("button").find((button) => button.text().includes("Edit Profile"))!.trigger("click");
    const modal = wrapper.getComponent(EditBeneficiaryModal);
    expect(modal.props("open")).toBe(true);
    modal.vm.$emit("save", "ben-1", { contact_phone: "invalid" });
    await flushPromises();

    expect(wrapper.text()).toContain("Profile could not be updated.");
    expect(wrapper.text()).toContain("Enter a valid phone number.");
    expect(wrapper.getComponent(EditBeneficiaryModal).props("open")).toBe(true);
  });

  it("updates the profile successfully and closes the editor", async () => {
    setOwnerTenant();
    mockBeneficiaryDetail();
    const toastStore = useToastStore();
    const updateSpy = vi.spyOn(beneficiariesApi, "updateBeneficiary").mockResolvedValue({
      beneficiary_id: "ben-1",
      status: "active",
    });
    const wrapper = await mountDetail();

    await wrapper.findAll("button").find((button) => button.text().includes("Edit Profile"))!.trigger("click");
    wrapper.getComponent(EditBeneficiaryModal).vm.$emit("save", "ben-1", { contact_phone: "+252-61-555-0111" });
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith("ben-1", { contact_phone: "+252-61-555-0111" });
    expect(wrapper.getComponent(EditBeneficiaryModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Beneficiary profile updated successfully.")).toBe(true);
  });
});
