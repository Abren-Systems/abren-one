import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import GrantDetailView from "./GrantDetailView.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { fundraisingApi } from "@/api/modules/fundraising";
import type { Grant } from "@/types/fundraising";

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

  function makeGrant(status: string = "proposed"): Grant {
    return {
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
      status,
      is_active: true,
    };
  }

  function mockGrantDetail(grant: Grant = makeGrant()) {
    vi.spyOn(fundraisingApi, "getGrant").mockResolvedValue(grant);
    vi.spyOn(fundraisingApi, "getDonations").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
  }

  async function mountGrant() {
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
    return wrapper;
  }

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
        base_currency: "ETB",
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

  it("shows a clear error when awarding a proposed grant fails", async () => {
    setOwnerTenant();
    mockGrantDetail();
    vi.spyOn(fundraisingApi, "awardGrant").mockRejectedValue(
      new ApiError(400, { detail: "The grant must be reviewed before award." })
    );
    const wrapper = await mountGrant();

    await wrapper.findAll("button").find((button) => button.text().includes("Award Grant"))!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("The grant must be reviewed before award.");
    expect(wrapper.text()).toContain("Water Resilience 2026");
  });

  it("activates an awarded grant and reloads its updated status", async () => {
    setOwnerTenant();
    const awardedGrant = makeGrant("awarded");
    vi.spyOn(fundraisingApi, "getGrant")
      .mockResolvedValueOnce(awardedGrant)
      .mockResolvedValue({ ...awardedGrant, status: "active" });
    vi.spyOn(fundraisingApi, "getDonations").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    const activateSpy = vi.spyOn(fundraisingApi, "activateGrant").mockResolvedValue({
      grant_id: "grant-1",
      status: "active",
    });
    const toastStore = useToastStore();
    const wrapper = await mountGrant();

    await wrapper.findAll("button").find((button) => button.text().includes("Activate Grant"))!.trigger("click");
    await flushPromises();

    expect(activateSpy).toHaveBeenCalledWith("grant-1");
    expect(wrapper.text()).toContain("Active");
    expect(toastStore.toasts.some((toast) => toast.message === "Grant activated successfully.")).toBe(true);
  });

  it("keeps the close confirmation open and displays API errors on failure", async () => {
    setOwnerTenant();
    mockGrantDetail(makeGrant("active"));
    const closeSpy = vi.spyOn(fundraisingApi, "closeGrant").mockRejectedValue(
      new ApiError(400, { detail: "A grant with outstanding funds cannot be closed." })
    );
    const wrapper = await mountGrant();

    await wrapper.findAll("button").find((button) => button.text().trim() === "Close Grant")!.trigger("click");
    const dialog = wrapper.findAll("dialog").find((element) => element.text().includes("Are you sure you want to close"));
    expect(dialog).toBeDefined();
    await dialog!.findAll("button").find((button) => button.text().trim() === "Close Grant")!.trigger("click");
    await flushPromises();

    expect(closeSpy).toHaveBeenCalledWith("grant-1");
    expect(wrapper.text()).toContain("A grant with outstanding funds cannot be closed.");
    expect((dialog!.element as HTMLDialogElement).open).toBe(true);
  });

  it("keeps grant details available when its donation history fails to load", async () => {
    setOwnerTenant();
    vi.spyOn(fundraisingApi, "getGrant").mockResolvedValue(makeGrant("active"));
    vi.spyOn(fundraisingApi, "getDonations").mockRejectedValue(new Error("Donation service unavailable."));
    const wrapper = await mountGrant();

    expect(wrapper.text()).toContain("Water Resilience 2026");
    await wrapper.findAll("button").find((button) => button.text().includes("Donations"))!.trigger("click");
    expect(wrapper.text()).toContain("No Grant Donations");
    expect(wrapper.text()).not.toContain("Donation service unavailable.");
  });
});
