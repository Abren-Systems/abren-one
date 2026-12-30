import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ProjectActivitiesView from "./ProjectActivitiesView.vue";
import ProjectActivitiesTable from "@/components/programs/ProjectActivitiesTable.vue";
import CreateProjectActivityModal from "@/components/programs/modals/CreateProjectActivityModal.vue";
import EditProjectActivityModal from "@/components/programs/modals/EditProjectActivityModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { programsApi } from "@/api/modules/programs";

describe("ProjectActivitiesView.vue", () => {
  const project = {
    id: "proj-1",
    organization_id: "org-1",
    program_id: "prog-1",
    name: "Dolo Borehole",
    description: "Borehole rehabilitation",
    budget_currency: "USD",
    status: "in_progress",
  };
  const activity = {
    id: "act-1",
    organization_id: "org-1",
    project_id: "proj-1",
    name: "Solar Pump Install",
    status: "planned",
    due_date: "2026-07-01",
  };

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  function setOwnerTenant() {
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
  }

  function mockProjectActivityLists() {
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [project],
    });
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [activity],
    });
  }

  it("loads and renders activities", async () => {
    setOwnerTenant();
    mockProjectActivityLists();

    const wrapper = mount(ProjectActivitiesView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Solar Pump Install");
    expect(wrapper.text()).toContain("Dolo Borehole");
  });

  it("keeps the create modal open and shows validation errors after create fails", async () => {
    setOwnerTenant();
    mockProjectActivityLists();
    vi.spyOn(programsApi, "createProjectActivity").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "name", message: "Activity name is required.", code: "invalid" }],
      })
    );
    const wrapper = mount(ProjectActivitiesView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    wrapper.getComponent(ProjectActivitiesTable).vm.$emit("openCreateActivity");
    await flushPromises();
    expect(wrapper.getComponent(CreateProjectActivityModal).props("open")).toBe(true);

    wrapper.getComponent(CreateProjectActivityModal).vm.$emit("create", {
      project_id: "proj-1",
      name: "Solar Pump Install",
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Validation failed.");
    expect(wrapper.getComponent(CreateProjectActivityModal).props("open")).toBe(true);
  });

  it("keeps the edit modal open and shows errors when an activity update fails", async () => {
    setOwnerTenant();
    mockProjectActivityLists();
    vi.spyOn(programsApi, "updateProjectActivity").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "status", message: "Invalid status transition.", code: "invalid" }],
      })
    );
    const wrapper = mount(ProjectActivitiesView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    wrapper.getComponent(ProjectActivitiesTable).vm.$emit("editActivity", activity);
    await flushPromises();
    expect(wrapper.getComponent(EditProjectActivityModal).props("open")).toBe(true);

    wrapper.getComponent(EditProjectActivityModal).vm.$emit("save", "act-1", {
      status: "completed",
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Invalid status transition.");
    expect(wrapper.getComponent(EditProjectActivityModal).props("open")).toBe(true);
  });

  it("creates an activity and closes the form after success", async () => {
    setOwnerTenant();
    mockProjectActivityLists();
    const createSpy = vi.spyOn(programsApi, "createProjectActivity").mockResolvedValue({ activity_id: "act-2" });
    const toastStore = useToastStore();
    const wrapper = mount(ProjectActivitiesView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text().includes("New Activity"))!.trigger("click");
    const modal = wrapper.getComponent(CreateProjectActivityModal);
    await modal.find("#act-name").setValue("  Pump Commissioning  ");
    await modal.find("#act-due").setValue("2026-09-15");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({
      project_id: "proj-1",
      name: "Pump Commissioning",
      due_date: "2026-09-15",
    });
    expect(wrapper.getComponent(CreateProjectActivityModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === 'Activity "Pump Commissioning" created successfully.')).toBe(
      true
    );
  });

  it("updates an activity and closes the form after success", async () => {
    setOwnerTenant();
    mockProjectActivityLists();
    const updateSpy = vi.spyOn(programsApi, "updateProjectActivity").mockResolvedValue({ activity_id: "act-1", status: "completed" });
    const toastStore = useToastStore();
    const wrapper = mount(ProjectActivitiesView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    const modal = wrapper.getComponent(EditProjectActivityModal);
    await modal.find("#edit-act-name").setValue("Solar Pump Maintenance");
    await modal.find("#edit-act-status").setValue("completed");
    await modal.find("#edit-act-due").setValue("");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith("act-1", {
      name: "Solar Pump Maintenance",
      status: "completed",
      due_date: null,
    });
    expect(wrapper.getComponent(EditProjectActivityModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Activity updated successfully.")).toBe(true);
  });

  it("surfaces an error when the activity list cannot be loaded", async () => {
    setOwnerTenant();
    mockProjectActivityLists();
    vi.spyOn(programsApi, "getProjectActivities").mockRejectedValue(new Error("Activity service unavailable."));
    const toastStore = useToastStore();

    const wrapper = mount(ProjectActivitiesView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Activity service unavailable.");
    expect(toastStore.toasts.some((toast) => toast.message === "Activity service unavailable.")).toBe(true);
  });
});
