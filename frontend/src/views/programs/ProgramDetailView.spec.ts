import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import ProgramDetailView from "./ProgramDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";

describe("ProgramDetailView.vue", () => {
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

  it("loads program details with linked projects and activities tabs", async () => {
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

    vi.spyOn(programsApi, "getProgram").mockResolvedValue({
      id: "prog-1",
      organization_id: "org-1",
      name: "Clean Water Initiative",
      description: "Rural borehole & WASH access",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
      is_active: true,
      status: "active",
    });
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "prj-1",
          organization_id: "org-1",
          program_id: "prog-1",
          name: "Dolo Borehole",
          status: "in_progress",
          budget_currency: "USD",
        },
      ],
    });
    vi.spyOn(programsApi, "getActivities").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "act-1",
          organization_id: "org-1",
          project_id: "prj-1",
          name: "Solar Pump Install",
          status: "pending",
          due_date: null,
        },
      ],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/programs", component: { template: "<div />" } },
        { path: "/programs/:id", component: ProgramDetailView },
      ],
    });
    await router.push("/programs/prog-1");
    await router.isReady();

    const wrapper = mount(ProgramDetailView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Clean Water Initiative");
    expect(wrapper.text()).toContain("Rural borehole & WASH access");

    const prjTab = wrapper.findAll("button").find((b) => b.text().includes("Projects"));
    await prjTab!.trigger("click");
    expect(wrapper.text()).toContain("Dolo Borehole");

    const actTab = wrapper.findAll("button").find((b) => b.text().includes("Activities"));
    await actTab!.trigger("click");
    expect(wrapper.text()).toContain("Solar Pump Install");
  });
});
