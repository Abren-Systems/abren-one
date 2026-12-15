import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ActivitiesView from "./ActivitiesView.vue";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";

describe("ActivitiesView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("loads and renders activities", async () => {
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

    vi.spyOn(programsApi, "getPrograms").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({
      count: 1,
      limit: 500,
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
    vi.spyOn(programsApi, "getActivities").mockResolvedValue({
      count: 1,
      limit: 25,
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

    const wrapper = mount(ActivitiesView);
    await flushPromises();

    expect(wrapper.text()).toContain("Solar Pump Install");
    expect(wrapper.text()).toContain("Dolo Borehole");
  });
});
