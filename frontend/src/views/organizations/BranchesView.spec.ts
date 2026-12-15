import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import BranchesView from "./BranchesView.vue";
import CreateBranchModal from "@/components/organizations/modals/CreateBranchModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { organizationsApi } from "@/api/modules/organizations";

describe("BranchesView.vue", () => {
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

  function mockBranches() {
    vi.spyOn(organizationsApi, "getBranches").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "br-1",
          organization_id: "org-1",
          name: "Headquarters",
          code: "HQ",
          is_headquarters: true,
          is_active: true,
        },
      ],
    });
  }

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/organizations/branches", component: BranchesView }],
    });
    await router.push("/organizations/branches");
    await router.isReady();
    const wrapper = mount(BranchesView, { global: { plugins: [router] } });
    await flushPromises();
    return wrapper;
  }

  it("loads and renders the active organization profile banner alongside branches", async () => {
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

    const currentOrgSpy = vi.spyOn(organizationsApi, "getCurrentOrganization").mockResolvedValue({
      id: "org-1",
      name: "Al Makhtum Foundation",
      slug: "al-makhtum",
      status: "active",
      is_active: true,
      base_currency: "ETB",
      fiscal_year_start_month: 7,
      fiscal_year_start_day: 8,
    });
    vi.spyOn(organizationsApi, "getBranches").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "br-1",
          organization_id: "org-1",
          name: "Headquarters",
          code: "HQ",
          is_headquarters: true,
          is_active: true,
        },
      ],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/organizations/branches", component: BranchesView }],
    });
    await router.push("/organizations/branches");
    await router.isReady();

    const wrapper = mount(BranchesView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    expect(currentOrgSpy).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain("Al Makhtum Foundation");
    expect(wrapper.text()).toContain("al-makhtum");
    expect(wrapper.text()).toContain("Headquarters");
  });

  it("creates a branch and closes the form after success", async () => {
    setOwnerTenant();
    mockBranches();
    vi.spyOn(organizationsApi, "getCurrentOrganization").mockResolvedValue({
      id: "org-1",
      name: "Al Makhtum Foundation",
      slug: "al-makhtum",
      status: "active",
      is_active: true,
      base_currency: "ETB",
      fiscal_year_start_month: 7,
      fiscal_year_start_day: 8,
    });
    const createSpy = vi.spyOn(organizationsApi, "createBranch").mockResolvedValue({
      branch_id: "br-2",
    });
    const toastStore = useToastStore();
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Branch"))!.trigger("click");
    const modal = wrapper.getComponent(CreateBranchModal);
    await modal.find("#branch-name").setValue("  Regional Office  ");
    await modal.find("#branch-code").setValue(" ro-n ");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({ name: "Regional Office", code: "RO-N" });
    expect(wrapper.getComponent(CreateBranchModal).props("open")).toBe(false);
    expect(
      toastStore.toasts.some((toast) => toast.message === 'Branch "Regional Office" created successfully.')
    ).toBe(true);
  });

  it("keeps branch creation open and shows API validation errors", async () => {
    setOwnerTenant();
    mockBranches();
    vi.spyOn(organizationsApi, "getCurrentOrganization").mockResolvedValue({
      id: "org-1",
      name: "Al Makhtum Foundation",
      slug: "al-makhtum",
      status: "active",
      is_active: true,
      base_currency: "ETB",
      fiscal_year_start_month: 7,
      fiscal_year_start_day: 8,
    });
    vi.spyOn(organizationsApi, "createBranch").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Branch could not be created.",
        details: [{ field: "code", message: "Choose a unique branch code.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Branch"))!.trigger("click");
    const modal = wrapper.getComponent(CreateBranchModal);
    await modal.find("#branch-name").setValue("Regional Office");
    await modal.find("#branch-code").setValue("RO-N");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Branch could not be created.");
    expect(wrapper.text()).toContain("Choose a unique branch code.");
    expect(wrapper.getComponent(CreateBranchModal).props("open")).toBe(true);
  });

  it("notifies the user when loading the organization profile fails", async () => {
    setOwnerTenant();
    mockBranches();
    vi.spyOn(organizationsApi, "getCurrentOrganization").mockRejectedValue(
      new Error("Organization profile service unavailable.")
    );
    const toastStore = useToastStore();

    const wrapper = await mountView();

    expect(wrapper.text()).toContain("Headquarters");
    expect(
      toastStore.toasts.some((toast) => toast.message === "Organization profile service unavailable." && toast.kind === "error")
    ).toBe(true);
  });
});
