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

  it("creates, activates, and closes grants via UI controls", async () => {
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
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "donor-1",
          organization_id: "org-1",
          name: "Global Relief",
          donor_type: "institutional",
          email: "grants@relief.org",
          status: "active",
          is_active: true,
        },
      ],
    });
    vi.spyOn(fundraisingApi, "getGrants").mockResolvedValue({
      count: 2,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "grant-awarded",
          organization_id: "org-1",
          donor_id: "donor-1",
          donor_name: "Global Relief",
          title: "Awarded Grant",
          reference_code: "GR-2026-02",
          total_amount: "40000.00",
          currency: "USD",
          status: "awarded",
          is_active: true,
        },
        {
          id: "grant-active",
          organization_id: "org-1",
          donor_id: "donor-1",
          donor_name: "Global Relief",
          title: "Active Grant",
          reference_code: "GR-2026-03",
          total_amount: "60000.00",
          currency: "USD",
          status: "active",
          is_active: true,
        },
      ],
    });

    const createSpy = vi.spyOn(fundraisingApi, "createGrant").mockResolvedValue({
      grant_id: "grant-new",
    });
    const activateSpy = vi.spyOn(fundraisingApi, "activateGrant").mockResolvedValue({
      grant_id: "grant-awarded",
      status: "active",
    });
    const closeSpy = vi.spyOn(fundraisingApi, "closeGrant").mockResolvedValue({
      grant_id: "grant-active",
      status: "closed",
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

    // Activate awarded grant
    const activateBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Activate");
    expect(activateBtn).toBeDefined();
    await activateBtn!.trigger("click");
    await flushPromises();
    expect(activateSpy).toHaveBeenCalledWith("grant-awarded", undefined);

    // Close active grant via confirmation modal
    const closeBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Close");
    expect(closeBtn).toBeDefined();
    await closeBtn!.trigger("click");
    await flushPromises();
    const confirmCloseBtn = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Close Grant");
    expect(confirmCloseBtn).toBeDefined();
    await confirmCloseBtn!.trigger("click");
    await flushPromises();
    expect(closeSpy).toHaveBeenCalledWith("grant-active", undefined);

    // Open New Grant modal and create a grant
    const newBtn = wrapper.findAll("button").find((b) => b.text().includes("+ New Grant"));
    expect(newBtn).toBeDefined();
    await newBtn!.trigger("click");
    await flushPromises();

    await wrapper.find("#grant-title").setValue("Nutrition Window 2026");
    await wrapper.find("#grant-ref").setValue("GR-2026-04");
    await wrapper.find("#grant-amount").setValue("95000");
    await wrapper.find("#grant-end").setValue("2026-12-31");
    await wrapper.find("form.modal-form").trigger("submit");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        donor_id: "donor-1",
        title: "Nutrition Window 2026",
        reference_code: "GR-2026-04",
        total_amount: 95000,
      })
    );
  });
});
