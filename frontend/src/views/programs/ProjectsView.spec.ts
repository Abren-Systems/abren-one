import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ProjectsView from "./ProjectsView.vue";
import ProjectsTable from "@/components/programs/ProjectsTable.vue";
import CreateProjectModal from "@/components/programs/modals/CreateProjectModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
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
    vi.spyOn(programsApi, "getActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
  }

  it("loads and renders projects", async () => {
    setOwnerTenant();
    mockProjectLists();

    const wrapper = mount(ProjectsView);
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
    const wrapper = mount(ProjectsView);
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
    const wrapper = mount(ProjectsView);
    await flushPromises();

    wrapper.getComponent(ProjectsTable).vm.$emit("editProject", project);
    await flushPromises();

    expect(wrapper.text()).toContain("Project details unavailable.");
    expect(wrapper.getComponent(CreateProjectModal).props("open")).toBe(false);
  });
});
