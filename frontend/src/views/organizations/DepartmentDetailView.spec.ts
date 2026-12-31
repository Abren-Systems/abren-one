import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import DepartmentDetailView from "./DepartmentDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { organizationsApi } from "@/api/modules/organizations";

describe("DepartmentDetailView.vue", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
      base_currency: "ETB",
    }];
    tenant.selectOrganization("org-1");
  });

  it("loads department details and resolves branch name", async () => {
    vi.spyOn(organizationsApi, "getDepartment").mockResolvedValue({
      id: "dept-1",
      organization_id: "org-1",
      branch_id: "br-1",
      name: "Logistics & Supply",
      code: "LOG",
      is_active: true,
    });
    vi.spyOn(organizationsApi, "getBranches").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [{
        id: "br-1",
        organization_id: "org-1",
        name: "Addis HQ",
        code: "ADD-HQ",
        is_headquarters: true,
        is_active: true,
      }],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/organizations/departments", component: { template: "<div />" } },
        { path: "/organizations/departments/:id", component: DepartmentDetailView },
      ],
    });
    await router.push("/organizations/departments/dept-1");
    await router.isReady();

    const wrapper = mount(DepartmentDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Logistics & Supply");
    expect(wrapper.text()).toContain("LOG");
    expect(wrapper.text()).toContain("Addis HQ");
    expect(wrapper.text()).toContain("ADD-HQ");
  });

  it("shows organization-wide scope when branch_id is null and surfaces load errors", async () => {
    vi.spyOn(organizationsApi, "getDepartment").mockResolvedValueOnce({
      id: "dept-2",
      organization_id: "org-1",
      branch_id: null,
      name: "Finance",
      code: "FIN",
      is_active: true,
    });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/organizations/departments", component: { template: "<div />" } },
        { path: "/organizations/departments/:id", component: DepartmentDetailView },
      ],
    });
    await router.push("/organizations/departments/dept-2");
    await router.isReady();
    const wrapper = mount(DepartmentDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();
    expect(wrapper.text()).toContain("Organization-wide");

    vi.spyOn(organizationsApi, "getDepartment").mockRejectedValueOnce(new Error("Department missing."));
    await router.push("/organizations/departments/missing");
    await flushPromises();
    expect(wrapper.text()).toContain("Department missing.");
  });
});
