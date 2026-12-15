import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import BranchesView from "./BranchesView.vue";
import { useTenantStore } from "@/stores/tenant";
import { organizationsApi } from "@/api/modules/organizations";

describe("BranchesView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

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
      },
    ];
    tenantStore.selectOrganization("org-1");

    const currentOrgSpy = vi.spyOn(organizationsApi, "getCurrentOrganization").mockResolvedValue({
      id: "org-1",
      name: "Al Makhtum Foundation",
      slug: "al-makhtum",
      status: "active",
      is_active: true,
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
});
