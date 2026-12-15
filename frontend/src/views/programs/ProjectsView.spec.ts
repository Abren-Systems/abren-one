import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ProjectsView from "./ProjectsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";

describe("ProjectsView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("loads and renders projects", async () => {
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
      results: [{
        id: "proj-1",
        organization_id: "org-1",
        program_id: "prog-1",
        name: "Dolo Borehole",
        description: "Borehole rehabilitation",
        budget_currency: "USD",
        status: "in_progress",
      }],
    });
    vi.spyOn(programsApi, "getActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });

    const wrapper = mount(ProjectsView);
    await flushPromises();

    expect(wrapper.text()).toContain("Dolo Borehole");
    expect(wrapper.text()).toContain("Clean Water");
  });
});
