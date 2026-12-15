import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import DeliveriesView from "./DeliveriesView.vue";
import { useTenantStore } from "@/stores/tenant";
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
});
