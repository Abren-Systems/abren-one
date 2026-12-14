import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import DonorDetailView from "./DonorDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { fundraisingApi } from "@/api/modules/fundraising";

describe("DonorDetailView", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
  });

  it("loads donor profile, linked grants, and donations", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "staff",
        status: "active",
        is_active: true,
      },
    ];
    tenantStore.selectOrganization("org-1");

    const donorSpy = vi.spyOn(fundraisingApi, "getDonor").mockResolvedValue({
      id: "donor-1",
      organization_id: "org-1",
      name: "Global Relief Trust",
      donor_type: "foundation",
      email: "grants@grt.org",
      phone: "+1-555-0100",
      status: "active",
      is_active: true,
    });
    const grantsSpy = vi.spyOn(fundraisingApi, "getGrants").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "g-1",
          organization_id: "org-1",
          donor_id: "donor-1",
          title: "Clean Water 2026",
          reference_code: "GRT-2026-01",
          total_amount: "100000.00",
          currency: "USD",
          start_date: "2026-01-01",
          end_date: "2026-12-31",
          status: "active",
          is_active: true,
        },
      ],
    });
    const donationsSpy = vi.spyOn(fundraisingApi, "getDonations").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "don-1",
          organization_id: "org-1",
          donor_id: "donor-1",
          donor_name: "Global Relief Trust",
          grant_id: "g-1",
          amount: "25000.00",
          currency: "USD",
          received_at: "2026-03-01T12:00:00Z",
          payment_method: "bank_transfer",
          status: "recorded",
          program_id: null,
        },
      ],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/fundraising", component: { template: "<div />" } },
        { path: "/fundraising/donors/:id", component: DonorDetailView },
      ],
    });
    await router.push("/fundraising/donors/donor-1");
    await router.isReady();

    const wrapper = mount(DonorDetailView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    expect(donorSpy).toHaveBeenCalledWith("donor-1");
    expect(grantsSpy).toHaveBeenCalledWith({ donor_id: "donor-1", limit: 500 });
    expect(donationsSpy).toHaveBeenCalledWith({ donor_id: "donor-1", limit: 500 });
    expect(wrapper.text()).toContain("Global Relief Trust");
    expect(wrapper.text()).toContain("grants@grt.org");

    const grantsTab = wrapper.findAll("button").find((b) => b.text().includes("Grants"));
    await grantsTab?.trigger("click");
    expect(wrapper.text()).toContain("Clean Water 2026");

    const donationsTab = wrapper.findAll("button").find((b) => b.text().includes("Donations"));
    await donationsTab?.trigger("click");
    expect(wrapper.text()).toContain("25000.00");
  });
});
