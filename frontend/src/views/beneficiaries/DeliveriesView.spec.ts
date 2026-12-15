import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import DeliveriesView from "./DeliveriesView.vue";
import RecordDeliveryModal from "@/components/beneficiaries/modals/RecordDeliveryModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { beneficiariesApi } from "@/api/modules/beneficiaries";

describe("DeliveriesView.vue", () => {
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

  function mockDeliveryLookups() {
    vi.spyOn(beneficiariesApi, "getBeneficiaries").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "ben-1",
          organization_id: "org-1",
          beneficiary_type: "individual",
          identification_number: "",
          display_name: "Amina Hassan",
          status: "active",
          vulnerability_level: "high",
          is_active: true,
        },
      ],
    });
    vi.spyOn(beneficiariesApi, "getDeliveries").mockResolvedValue({
      count: 0,
      limit: 25,
      offset: 0,
      results: [],
    });
  }

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/beneficiaries/deliveries", component: DeliveriesView }],
    });
    await router.push("/beneficiaries/deliveries");
    await router.isReady();
    const wrapper = mount(DeliveriesView, { global: { plugins: [router] } });
    await flushPromises();
    return wrapper;
  }

  it("loads delivery record via getDelivery when a row is clicked", async () => {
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

    const delivery = {
      id: "del-1",
      organization_id: "org-1",
      beneficiary_id: "ben-1",
      beneficiary_name: "Amina Hassan",
      program_id: null,
      activity_id: null,
      service_type: "food_aid",
      quantity: "25.00",
      unit: "kg",
      delivery_date: "2026-05-12",
      status: "completed",
      notes: "Monthly ration pack",
    };

    vi.spyOn(beneficiariesApi, "getBeneficiaries").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(beneficiariesApi, "getDeliveries").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [delivery],
    });
    const getDeliverySpy = vi.spyOn(beneficiariesApi, "getDelivery").mockResolvedValue(delivery);

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/beneficiaries/deliveries", component: DeliveriesView }],
    });
    await router.push("/beneficiaries/deliveries");
    await router.isReady();

    const wrapper = mount(DeliveriesView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(getDeliverySpy).toHaveBeenCalledWith("del-1");
    expect(wrapper.text()).toContain("Monthly ration pack");
  });

  it("records a delivery and closes the form after success", async () => {
    setOwnerTenant();
    mockDeliveryLookups();
    const recordSpy = vi.spyOn(beneficiariesApi, "recordDelivery").mockResolvedValue({
      delivery_id: "del-2",
    });
    const toastStore = useToastStore();
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("Record Delivery"))!.trigger("click");
    const modal = wrapper.getComponent(RecordDeliveryModal);
    await modal.find("#del-type").setValue("medical_support");
    await modal.find("#del-date").setValue("2026-06-10");
    await modal.find("#del-qty").setValue("2.5");
    await modal.find("#del-unit").setValue("kits");
    await modal.find("#del-notes").setValue("Clinic restock");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(recordSpy).toHaveBeenCalledWith({
      beneficiary_id: "ben-1",
      service_type: "medical_support",
      delivery_date: "2026-06-10",
      quantity: 2.5,
      unit: "kits",
      notes: "Clinic restock",
    });
    expect(wrapper.getComponent(RecordDeliveryModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Service delivery event recorded successfully.")).toBe(
      true
    );
  });

  it("keeps the delivery form open and shows API validation errors", async () => {
    setOwnerTenant();
    mockDeliveryLookups();
    vi.spyOn(beneficiariesApi, "recordDelivery").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Delivery could not be recorded.",
        details: [{ field: "quantity", message: "Quantity exceeds the approved allocation.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("Record Delivery"))!.trigger("click");
    const modal = wrapper.getComponent(RecordDeliveryModal);
    await modal.find("#del-qty").setValue("4");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Delivery could not be recorded.");
    expect(wrapper.text()).toContain("Quantity exceeds the approved allocation.");
    expect(wrapper.getComponent(RecordDeliveryModal).props("open")).toBe(true);
  });

  it("shows a clear error when inspecting a delivery fails", async () => {
    setOwnerTenant();
    mockDeliveryLookups();
    vi.spyOn(beneficiariesApi, "getDeliveries").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "del-1",
          organization_id: "org-1",
          beneficiary_id: "ben-1",
          beneficiary_name: "Amina Hassan",
          program_id: null,
          activity_id: null,
          service_type: "food_assistance",
          quantity: "25.00",
          unit: "kg",
          delivery_date: "2026-05-12",
          status: "completed",
          notes: "",
        },
      ],
    });
    vi.spyOn(beneficiariesApi, "getDelivery").mockRejectedValue(
      new ApiError(503, { detail: "Delivery details are temporarily unavailable." })
    );
    const wrapper = await mountView();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Delivery details are temporarily unavailable.");
    expect(wrapper.findAll("dialog").some((dialog) => dialog.text().includes("Delivery · Amina Hassan"))).toBe(false);
  });
});
