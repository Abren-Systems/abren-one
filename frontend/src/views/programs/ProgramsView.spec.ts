import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import ProgramsView from "./ProgramsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";

describe("ProgramsView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("loads and renders programs", async () => {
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
      limit: 25,
      offset: 0,
      results: [{
        id: "prog-1",
        organization_id: "org-1",
        name: "Clean Water",
        description: "Rural WASH access",
        start_date: "2026-01-01",
        end_date: "2026-12-31",
        is_active: true,
        status: "active",
      }],
    });
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(programsApi, "getActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/programs", component: ProgramsView },
        { path: "/programs/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/programs");
    await router.isReady();

    const wrapper = mount(ProgramsView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Clean Water");
    expect(wrapper.text()).toContain("Rural WASH access");
  });
});
