import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import GrantsView from "./GrantsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { fundraisingApi } from "@/api/modules/fundraising";

describe("GrantsView.vue", () => {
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

  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
  });

  it("loads grants and triggers Award lifecycle transition", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "USD",
      },
    ];
    tenantStore.selectOrganization("org-1");

    vi.spyOn(fundraisingApi, "getDonors").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(fundraisingApi, "getGrants").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "grant-1",
          organization_id: "org-1",
          donor_id: "donor-1",
          donor_name: "Global Relief",
          title: "WASH Resilience Grant",
          reference_code: "GR-2026-01",
          total_amount: "75000.00",
          currency: "USD",
          status: "proposed",
          is_active: true,
        },
      ],
    });
    const awardSpy = vi.spyOn(fundraisingApi, "awardGrant").mockResolvedValue({
      grant_id: "grant-1",
      status: "awarded",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/fundraising/grants", component: GrantsView },
        { path: "/fundraising/grants/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/fundraising/grants");
    await router.isReady();

    const wrapper = mount(GrantsView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("WASH Resilience Grant");
    const awardBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Award");
    expect(awardBtn).toBeDefined();
    await awardBtn!.trigger("click");
    await flushPromises();

    expect(awardSpy).toHaveBeenCalledWith("grant-1", undefined);
  });
});
