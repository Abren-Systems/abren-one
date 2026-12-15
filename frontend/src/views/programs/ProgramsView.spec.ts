import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import ProgramsView from "./ProgramsView.vue";
import ProgramsTable from "@/components/programs/ProgramsTable.vue";
import CreateProgramModal from "@/components/programs/modals/CreateProgramModal.vue";
import EditProgramModal from "@/components/programs/modals/EditProgramModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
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
      base_currency: "ETB",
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
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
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

  it("creates a program and closes the form after success", async () => {
    setOwnerTenant();
    mockProgramLists();
    const createSpy = vi.spyOn(programsApi, "createProgram").mockResolvedValue({ program_id: "prog-2" });
    const toastStore = useToastStore();
    const wrapper = await mountPrograms();

    await wrapper.findAll("button").find((button) => button.text().includes("New Program"))!.trigger("click");
    const modal = wrapper.getComponent(CreateProgramModal);
    await modal.find("#prog-name").setValue("  Health Access  ");
    await modal.find("#prog-desc").setValue("Expand rural clinic access");
    await modal.find("#prog-start").setValue("2026-03-01");
    await modal.find("#prog-end").setValue("2026-12-31");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({
      name: "Health Access",
      description: "Expand rural clinic access",
      start_date: "2026-03-01",
      end_date: "2026-12-31",
    });
    expect(wrapper.getComponent(CreateProgramModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === 'Program "Health Access" created successfully.')).toBe(
      true
    );
  });

  it("loads a program and saves edits successfully", async () => {
    setOwnerTenant();
    mockProgramLists();
    vi.spyOn(programsApi, "getProgram").mockResolvedValue({
      ...program,
      status: "active",
    });
    const updateSpy = vi.spyOn(programsApi, "updateProgram").mockResolvedValue({
      program_id: "prog-1",
      status: "completed",
    });
    const toastStore = useToastStore();
    const wrapper = await mountPrograms();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();
    const modal = wrapper.getComponent(EditProgramModal);
    expect(modal.props("open")).toBe(true);
    expect(modal.props("program")).toMatchObject({ id: "prog-1", name: "Clean Water" });
    await modal.find("#edit-prog-name").setValue("Water Resilience");
    await modal.find("#edit-prog-status").setValue("completed");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith("prog-1", {
      name: "Water Resilience",
      description: "Rural WASH access",
      status: "completed",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
    });
    expect(wrapper.getComponent(EditProgramModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Program updated successfully.")).toBe(true);
  });

  it("keeps the edit form open and shows field errors when an update fails", async () => {
    setOwnerTenant();
    mockProgramLists();
    vi.spyOn(programsApi, "getProgram").mockResolvedValue({
      ...program,
      status: "active",
    });
    vi.spyOn(programsApi, "updateProgram").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Program could not be updated.",
        details: [{ field: "status", message: "The current program status cannot be changed.", code: "invalid" }],
      })
    );
    const wrapper = await mountPrograms();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();
    const modal = wrapper.getComponent(EditProgramModal);
    await modal.find("#edit-prog-status").setValue("completed");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Program could not be updated.");
    expect(wrapper.text()).toContain("The current program status cannot be changed.");
    expect(wrapper.getComponent(EditProgramModal).props("open")).toBe(true);
  });
});
