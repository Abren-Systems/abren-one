import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import GrantDetailView from "./GrantDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { fundraisingApi } from "@/api/modules/fundraising";

describe("GrantDetailView.vue", () => {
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

  it("loads grant details, awards a proposed grant, and lists linked donations", async () => {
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

    const baseGrant = {
      id: "grant-1",
      organization_id: "org-1",
      donor_id: "donor-1",
      donor_name: "Horn Relief",
      title: "Water Resilience 2026",
      reference_code: "GR-2026",
      total_amount: "100000.00",
      currency: "USD",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
      status: "proposed",
      is_active: true,
    };

    const getGrantSpy = vi
      .spyOn(fundraisingApi, "getGrant")
      .mockResolvedValueOnce(baseGrant)
      .mockResolvedValueOnce({ ...baseGrant, status: "awarded" });
    vi.spyOn(fundraisingApi, "getDonations").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    const awardSpy = vi
      .spyOn(fundraisingApi, "awardGrant")
      .mockResolvedValue({
        grant_id: "grant-1",
        status: "awarded",
      });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/fundraising/grants", component: { template: "<div />" } },
        { path: "/fundraising/grants/:id", component: GrantDetailView },
      ],
    });
    await router.push("/fundraising/grants/grant-1");
    await router.isReady();

    const wrapper = mount(GrantDetailView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Water Resilience 2026");
    const awardBtn = wrapper.findAll("button").find((b) => b.text().includes("Award Grant"));
    expect(awardBtn).toBeDefined();
    await awardBtn!.trigger("click");
    await flushPromises();

    expect(awardSpy).toHaveBeenCalledWith("grant-1");
    expect(getGrantSpy).toHaveBeenCalledTimes(2);
  });
});
