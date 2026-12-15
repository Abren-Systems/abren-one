import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import ProgramDetailView from "./ProgramDetailView.vue";
import EditProgramModal from "@/components/programs/modals/EditProgramModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { programsApi } from "@/api/modules/programs";

describe("ProgramDetailView.vue", () => {
  const program = {
    id: "prog-1",
    organization_id: "org-1",
    name: "Clean Water Initiative",
    description: "Rural borehole & WASH access",
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    is_active: true,
    status: "active",
  };
  const project = {
    id: "prj-1",
    organization_id: "org-1",
    program_id: "prog-1",
    name: "Dolo Borehole",
    description: "Borehole rehabilitation",
    status: "in_progress",
    budget_currency: "USD",
  };
  const activity = {
    id: "act-1",
    organization_id: "org-1",
    project_id: "prj-1",
    name: "Solar Pump Install",
    status: "pending",
    due_date: null,
  };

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

  function mockProgramDetail() {
    const getProgramSpy = vi.spyOn(programsApi, "getProgram").mockResolvedValue(program);
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [project],
    });
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [activity],
    });
    return getProgramSpy;
  }

  async function mountProgramDetail() {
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
    return wrapper;
  }

  it("loads program details with linked projects and activities tabs", async () => {
    setOwnerTenant();
    mockProgramDetail();
    const wrapper = await mountProgramDetail();

    expect(wrapper.text()).toContain("Clean Water Initiative");
    expect(wrapper.text()).toContain("Rural borehole & WASH access");

    const prjTab = wrapper.findAll("button").find((b) => b.text().includes("Projects"));
    await prjTab!.trigger("click");
    expect(wrapper.text()).toContain("Dolo Borehole");

    const actTab = wrapper.findAll("button").find((b) => b.text().includes("Activities"));
    await actTab!.trigger("click");
    expect(wrapper.text()).toContain("Solar Pump Install");
  });

  it("shows a clear error when the program itself cannot be loaded", async () => {
    setOwnerTenant();
    vi.spyOn(programsApi, "getProgram").mockRejectedValue(new Error("Program service unavailable."));
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });

    const wrapper = await mountProgramDetail();

    expect(wrapper.text()).toContain("Program service unavailable.");
    expect(wrapper.text()).toContain("Program Details");
  });

  it("shows empty states when linked projects and activities are unavailable", async () => {
    setOwnerTenant();
    vi.spyOn(programsApi, "getProgram").mockResolvedValue(program);
    vi.spyOn(programsApi, "getProjects").mockRejectedValue(new Error("Projects unavailable."));
    vi.spyOn(programsApi, "getProjectActivities").mockRejectedValue(new Error("Activities unavailable."));

    const wrapper = await mountProgramDetail();
    const projectTab = wrapper.findAll("button").find((button) => button.text().includes("Projects"));
    await projectTab!.trigger("click");
    expect(wrapper.text()).toContain("No Linked Projects");

    const activityTab = wrapper.findAll("button").find((button) => button.text().includes("Activities"));
    await activityTab!.trigger("click");
    expect(wrapper.text()).toContain("No Linked Activities");
  });

  it("updates the program and reloads its detail after success", async () => {
    setOwnerTenant();
    const getProgramSpy = mockProgramDetail();
    const updateSpy = vi.spyOn(programsApi, "updateProgram").mockResolvedValue({
      program_id: "prog-1",
      status: "completed",
    });
    const toastStore = useToastStore();
    const wrapper = await mountProgramDetail();

    await wrapper.find("button").trigger("click");
    const modal = wrapper.getComponent(EditProgramModal);
    expect(modal.props("open")).toBe(true);
    await modal.find("#edit-prog-name").setValue("Water Resilience");
    await modal.find("#edit-prog-status").setValue("completed");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith("prog-1", {
      name: "Water Resilience",
      description: "Rural borehole & WASH access",
      status: "completed",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
    });
    expect(getProgramSpy).toHaveBeenCalledTimes(2);
    expect(modal.props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Program updated successfully.")).toBe(true);
  });

  it("keeps the edit dialog open and displays validation errors when save fails", async () => {
    setOwnerTenant();
    mockProgramDetail();
    vi.spyOn(programsApi, "updateProgram").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Program update rejected.",
        details: [{ field: "status", message: "This status transition is not allowed.", code: "invalid" }],
      })
    );
    const wrapper = await mountProgramDetail();

    await wrapper.find("button").trigger("click");
    const modal = wrapper.getComponent(EditProgramModal);
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Program update rejected.");
    expect(wrapper.text()).toContain("This status transition is not allowed.");
    expect(modal.props("open")).toBe(true);
  });
});
