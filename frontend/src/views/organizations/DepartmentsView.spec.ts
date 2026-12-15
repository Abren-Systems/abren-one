import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import DepartmentsView from "./DepartmentsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { organizationsApi } from "@/api/modules/organizations";

describe("DepartmentsView.vue", () => {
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

  it("loads department details on row click and shows inspection modal", async () => {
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

    const dept = {
      id: "dept-1",
      organization_id: "org-1",
      name: "Logistics & Supply",
      code: "LOG",
      branch_id: null,
      is_active: true,
    };

    vi.spyOn(organizationsApi, "getDepartments").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [dept],
    });
    const getDeptSpy = vi.spyOn(organizationsApi, "getDepartment").mockResolvedValue(dept);

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/organizations/departments", component: DepartmentsView }],
    });
    await router.push("/organizations/departments");
    await router.isReady();

    const wrapper = mount(DepartmentsView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(getDeptSpy).toHaveBeenCalledWith("dept-1");
    expect(wrapper.text()).toContain("Branch Scope");
    expect(wrapper.text()).toContain("Organization-wide");
  });
});
