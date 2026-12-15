import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import ProgramsView from "./ProgramsView.vue";
import ProgramsTable from "@/components/programs/ProgramsTable.vue";
import CreateProgramModal from "@/components/programs/modals/CreateProgramModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";

describe("ProgramsView.vue", () => {
  const program = {
    id: "prog-1",
    organization_id: "org-1",
    name: "Clean Water",
    description: "Rural WASH access",
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    is_active: true,
    status: "active",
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

  function mockProgramLists() {
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [program],
    });
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(programsApi, "getActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
  }

  async function mountPrograms() {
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
    return wrapper;
  }

  it("loads and renders programs", async () => {
    setOwnerTenant();
    mockProgramLists();
    const wrapper = await mountPrograms();

    expect(wrapper.text()).toContain("Clean Water");
    expect(wrapper.text()).toContain("Rural WASH access");
  });

  it("keeps the create modal open and displays validation errors after a failed create", async () => {
    setOwnerTenant();
    mockProgramLists();
    vi.spyOn(programsApi, "createProgram").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "name", message: "Program name already exists.", code: "invalid" }],
      })
    );
    const wrapper = await mountPrograms();

    wrapper.getComponent(ProgramsTable).vm.$emit("openCreateProgram");
    await flushPromises();
    expect(wrapper.getComponent(CreateProgramModal).props("open")).toBe(true);

    wrapper.getComponent(CreateProgramModal).vm.$emit("create", {
      name: "Clean Water",
      description: "Rural WASH access",
      start_date: null,
      end_date: null,
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Validation failed.");
    expect(wrapper.text()).toContain("Program name already exists.");
    expect(wrapper.getComponent(CreateProgramModal).props("open")).toBe(true);
  });

  it("surfaces an error when loading a program for editing fails", async () => {
    setOwnerTenant();
    mockProgramLists();
    vi.spyOn(programsApi, "getProgram").mockRejectedValue(new Error("Program details unavailable."));
    const wrapper = await mountPrograms();

    wrapper.getComponent(ProgramsTable).vm.$emit("editProgram", program);
    await flushPromises();

    expect(wrapper.text()).toContain("Program details unavailable.");
    expect(wrapper.getComponent(CreateProgramModal).props("open")).toBe(false);
  });
});
