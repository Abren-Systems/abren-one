import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import BeneficiaryDetailView from "./BeneficiaryDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { beneficiariesApi } from "@/api/modules/beneficiaries";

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
});
