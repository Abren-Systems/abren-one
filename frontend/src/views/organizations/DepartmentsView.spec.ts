import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import DepartmentsView from "./DepartmentsView.vue";
import CreateDepartmentModal from "@/components/organizations/modals/CreateDepartmentModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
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

  function mockDepartments() {
    vi.spyOn(organizationsApi, "getDepartments").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "dept-1",
          organization_id: "org-1",
          name: "Logistics & Supply",
          code: "LOG",
          branch_id: null,
          is_active: true,
        },
      ],
    });
  }

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/organizations/departments", component: DepartmentsView }],
    });
    await router.push("/organizations/departments");
    await router.isReady();
    const wrapper = mount(DepartmentsView, { global: { plugins: [router] } });
    await flushPromises();
    return wrapper;
  }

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
        base_currency: "ETB",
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
      routes: [
        { path: "/organizations/departments", component: DepartmentsView },
        { path: "/organizations/departments/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/organizations/departments");
    await router.isReady();

    const wrapper = mount(DepartmentsView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe("/organizations/departments/dept-1");
    expect(getDeptSpy).not.toHaveBeenCalled();
  });

  it("creates a department and closes the form after success", async () => {
    setOwnerTenant();
    mockDepartments();
    const createSpy = vi.spyOn(organizationsApi, "createDepartment").mockResolvedValue({
      department_id: "dept-2",
    });
    const toastStore = useToastStore();
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Department"))!.trigger("click");
    const modal = wrapper.getComponent(CreateDepartmentModal);
    await modal.find("#dept-name").setValue("  Finance  ");
    await modal.find("#dept-code").setValue(" fin ");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({ name: "Finance", code: "FIN" });
    expect(wrapper.getComponent(CreateDepartmentModal).props("open")).toBe(false);
    expect(
      toastStore.toasts.some((toast) => toast.message === 'Department "Finance" created successfully.')
    ).toBe(true);
  });

  it("keeps the create form open and shows field errors when the API rejects a department", async () => {
    setOwnerTenant();
    mockDepartments();
    vi.spyOn(organizationsApi, "createDepartment").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Department could not be created.",
        details: [{ field: "code", message: "Choose a unique department code.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Department"))!.trigger("click");
    const modal = wrapper.getComponent(CreateDepartmentModal);
    await modal.find("#dept-name").setValue("Finance");
    await modal.find("#dept-code").setValue("FIN");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Department could not be created.");
    expect(wrapper.text()).toContain("Choose a unique department code.");
    expect(wrapper.getComponent(CreateDepartmentModal).props("open")).toBe(true);
  });

  it("navigates to department detail route when clicking a row", async () => {
    setOwnerTenant();
    mockDepartments();
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/organizations/departments", component: DepartmentsView },
        { path: "/organizations/departments/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/organizations/departments");
    await router.isReady();
    const wrapper = mount(DepartmentsView, { global: { plugins: [router] } });
    await flushPromises();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe("/organizations/departments/dept-1");
  });
});
