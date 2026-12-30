import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import ProjectsView from "./ProjectsView.vue";
import ProjectsTable from "@/components/programs/ProjectsTable.vue";
import CreateProjectModal from "@/components/programs/modals/CreateProjectModal.vue";
import EditProjectModal from "@/components/programs/modals/EditProjectModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { programsApi } from "@/api/modules/programs";

describe("ProjectsView.vue", () => {
  const project = {
    id: "proj-1",
    organization_id: "org-1",
    program_id: "prog-1",
    name: "Dolo Borehole",
    description: "Borehole rehabilitation",
    budget_currency: "USD",
    status: "in_progress",
  };

  let pinia: ReturnType<typeof createPinia>;
  let router: ReturnType<typeof createRouter>;

  beforeEach(async () => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/programs/projects", component: ProjectsView },
        { path: "/programs/projects/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/programs/projects");
    await router.isReady();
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

  function mockProjectLists() {
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [{
        id: "prog-1",
        organization_id: "org-1",
        name: "Clean Water",
        description: "Rural WASH",
        is_active: true,
        status: "active",
      }],
    });
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [project],
    });
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
  }

  it("loads and renders projects", async () => {
    setOwnerTenant();
    mockProjectLists();

    const wrapper = mount(ProjectsView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Dolo Borehole");
    expect(wrapper.text()).toContain("Clean Water");
  });

  it("keeps the create modal open and displays validation errors after a failed create", async () => {
    setOwnerTenant();
    mockProjectLists();
    vi.spyOn(programsApi, "createProject").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "name", message: "Project name is required.", code: "invalid" }],
      })
    );
    const wrapper = mount(ProjectsView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    wrapper.getComponent(ProjectsTable).vm.$emit("openCreateProject");
    await flushPromises();
    expect(wrapper.getComponent(CreateProjectModal).props("open")).toBe(true);

    wrapper.getComponent(CreateProjectModal).vm.$emit("create", {
      program_id: "prog-1",
      name: "Dolo Borehole",
      description: "Borehole rehabilitation",
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Validation failed.");
    expect(wrapper.text()).toContain("Project name is required.");
    expect(wrapper.getComponent(CreateProjectModal).props("open")).toBe(true);
  });

  it("surfaces an error when loading a project for editing fails", async () => {
    setOwnerTenant();
    mockProjectLists();
    vi.spyOn(programsApi, "getProject").mockRejectedValue(new Error("Project details unavailable."));
    const wrapper = mount(ProjectsView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    wrapper.getComponent(ProjectsTable).vm.$emit("editProject", project);
    await flushPromises();

    expect(wrapper.text()).toContain("Project details unavailable.");
    expect(wrapper.getComponent(CreateProjectModal).props("open")).toBe(false);
  });

  it("creates a project with its selected program and budget currency", async () => {
    setOwnerTenant();
    mockProjectLists();
    const createSpy = vi.spyOn(programsApi, "createProject").mockResolvedValue({ project_id: "proj-2" });
    const toastStore = useToastStore();
    const wrapper = mount(ProjectsView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text().includes("New Project"))!.trigger("click");
    const modal = wrapper.getComponent(CreateProjectModal);
    expect(modal.find("#prj-prog").element).toHaveProperty("value", "prog-1");
    await modal.find("#prj-name").setValue("  Rural Water  ");
    await modal.find("#prj-desc").setValue("  Restore community boreholes  ");
    await modal.find("#prj-curr").setValue("ETB");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({
      program_id: "prog-1",
      name: "Rural Water",
      description: "Restore community boreholes",
      budget_currency: "ETB",
    });
    expect(wrapper.getComponent(CreateProjectModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === 'Project "Rural Water" created successfully.')).toBe(
      true
    );
  });

  it("loads a project and saves edits with a normalized currency", async () => {
    setOwnerTenant();
    mockProjectLists();
    vi.spyOn(programsApi, "getProject").mockResolvedValue(project);
    const updateSpy = vi.spyOn(programsApi, "updateProject").mockResolvedValue({
      project_id: "proj-1",
      status: "completed",
    });
    const toastStore = useToastStore();
    const wrapper = mount(ProjectsView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();
    const modal = wrapper.getComponent(EditProjectModal);
    expect(modal.props("open")).toBe(true);
    expect(modal.props("project")).toMatchObject({ id: "proj-1", name: "Dolo Borehole" });
    await modal.find("#edit-proj-name").setValue("Dolo Borehole Renewal");
    await modal.find("#edit-proj-status").setValue("completed");
    await modal.find("#edit-proj-currency").setValue("etb");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith("proj-1", {
      name: "Dolo Borehole Renewal",
      description: "Borehole rehabilitation",
      status: "completed",
      budget_currency: "ETB",
    });
    expect(wrapper.getComponent(EditProjectModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Project updated successfully.")).toBe(true);
  });

  it("keeps the edit form open and shows field errors when an update fails", async () => {
    setOwnerTenant();
    mockProjectLists();
    vi.spyOn(programsApi, "getProject").mockResolvedValue(project);
    vi.spyOn(programsApi, "updateProject").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Project could not be updated.",
        details: [{ field: "budget_currency", message: "Currency is not supported.", code: "invalid" }],
      })
    );
    const wrapper = mount(ProjectsView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();
    const modal = wrapper.getComponent(EditProjectModal);
    await modal.find("#edit-proj-currency").setValue("XYZ");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Project could not be updated.");
    expect(wrapper.text()).toContain("Currency is not supported.");
    expect(wrapper.getComponent(EditProjectModal).props("open")).toBe(true);
  });
});
