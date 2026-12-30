import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import ProjectDetailView from "./ProjectDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";

describe("ProjectDetailView.vue", () => {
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
      base_currency: "USD",
    }];
    tenant.selectOrganization("org-1");
  });

  it("loads project detail, parent program link, and activities", async () => {
    vi.spyOn(programsApi, "getProject").mockResolvedValue({
      id: "proj-1",
      organization_id: "org-1",
      program_id: "prog-1",
      name: "Dolo Borehole",
      description: "Borehole rehabilitation",
      status: "in_progress",
      budget_currency: "USD",
    });
    vi.spyOn(programsApi, "getProgram").mockResolvedValue({
      id: "prog-1",
      organization_id: "org-1",
      name: "Clean Water",
      description: "Rural WASH",
      is_active: true,
      status: "active",
      start_date: null,
      end_date: null,
    });
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [{
        id: "act-1",
        organization_id: "org-1",
        project_id: "proj-1",
        name: "Solar Pump Install",
        status: "planned",
        due_date: "2026-07-01",
      }],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/programs/projects", component: { template: "<div />" } },
        { path: "/programs/projects/:id", component: ProjectDetailView },
        { path: "/programs/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/programs/projects/proj-1");
    await router.isReady();

    const wrapper = mount(ProjectDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Dolo Borehole");
    expect(wrapper.text()).toContain("Borehole rehabilitation");
    expect(wrapper.text()).toContain("Clean Water");

    await wrapper.findAll("[role='tab']").find((t) => t.text().includes("Activities"))!.trigger("click");
    expect(wrapper.text()).toContain("Solar Pump Install");
  });

  it("edits a project and surfaces errors on failure", async () => {
    vi.spyOn(programsApi, "getProject").mockResolvedValue({
      id: "proj-1",
      organization_id: "org-1",
      program_id: "prog-1",
      name: "Dolo Borehole",
      description: "Borehole rehabilitation",
      status: "in_progress",
      budget_currency: "USD",
    });
    vi.spyOn(programsApi, "getProgram").mockResolvedValue({
      id: "prog-1",
      organization_id: "org-1",
      name: "Clean Water",
      description: "",
      is_active: true,
      status: "active",
      start_date: null,
      end_date: null,
    });
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    const updateSpy = vi.spyOn(programsApi, "updateProject").mockResolvedValue({
      project_id: "proj-1",
      status: "completed",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/programs/projects", component: { template: "<div />" } },
        { path: "/programs/projects/:id", component: ProjectDetailView },
        { path: "/programs/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/programs/projects/proj-1");
    await router.isReady();
    const wrapper = mount(ProjectDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    await wrapper.findAll("button").find((b) => b.text().includes("Edit Project"))!.trigger("click");
    await wrapper.find("#edit-proj-name").setValue("Dolo Borehole Phase 2");
    await wrapper.find("dialog[open] form").trigger("submit");
    await flushPromises();
    expect(updateSpy).toHaveBeenCalledWith("proj-1", expect.objectContaining({ name: "Dolo Borehole Phase 2" }));

    updateSpy.mockRejectedValueOnce(new Error("Project save failed."));
    await wrapper.findAll("button").find((b) => b.text().includes("Edit Project"))!.trigger("click");
    await wrapper.find("dialog[open] form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Project save failed.");
  });
});
