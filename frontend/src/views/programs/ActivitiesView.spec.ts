import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ActivitiesView from "./ActivitiesView.vue";
import ActivitiesTable from "@/components/programs/ActivitiesTable.vue";
import CreateActivityModal from "@/components/programs/modals/CreateActivityModal.vue";
import EditActivityModal from "@/components/programs/modals/EditActivityModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";

describe("ActivitiesView.vue", () => {
  const project = {
    id: "proj-1",
    organization_id: "org-1",
    program_id: "prog-1",
    name: "Dolo Borehole",
    description: "Borehole rehabilitation",
    budget_currency: "USD",
    status: "in_progress",
  };
  const activity = {
    id: "act-1",
    organization_id: "org-1",
    project_id: "proj-1",
    name: "Solar Pump Install",
    status: "planned",
    due_date: "2026-07-01",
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

  function mockActivityLists() {
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(programsApi, "getProjects").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [project],
    });
    vi.spyOn(programsApi, "getActivities").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [activity],
    });
  }

  it("loads and renders activities", async () => {
    setOwnerTenant();
    mockActivityLists();

    const wrapper = mount(ActivitiesView);
    await flushPromises();

    expect(wrapper.text()).toContain("Solar Pump Install");
    expect(wrapper.text()).toContain("Dolo Borehole");
  });

  it("keeps the create modal open and shows validation errors after create fails", async () => {
    setOwnerTenant();
    mockActivityLists();
    vi.spyOn(programsApi, "createActivity").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "name", message: "Activity name is required.", code: "invalid" }],
      })
    );
    const wrapper = mount(ActivitiesView);
    await flushPromises();

    wrapper.getComponent(ActivitiesTable).vm.$emit("openCreateActivity");
    await flushPromises();
    expect(wrapper.getComponent(CreateActivityModal).props("open")).toBe(true);

    wrapper.getComponent(CreateActivityModal).vm.$emit("create", {
      project_id: "proj-1",
      name: "Solar Pump Install",
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Validation failed.");
    expect(wrapper.getComponent(CreateActivityModal).props("open")).toBe(true);
  });

  it("keeps the edit modal open and shows errors when an activity update fails", async () => {
    setOwnerTenant();
    mockActivityLists();
    vi.spyOn(programsApi, "updateActivity").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "status", message: "Invalid status transition.", code: "invalid" }],
      })
    );
    const wrapper = mount(ActivitiesView);
    await flushPromises();

    wrapper.getComponent(ActivitiesTable).vm.$emit("editActivity", activity);
    await flushPromises();
    expect(wrapper.getComponent(EditActivityModal).props("open")).toBe(true);

    wrapper.getComponent(EditActivityModal).vm.$emit("save", "act-1", {
      status: "completed",
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Invalid status transition.");
    expect(wrapper.getComponent(EditActivityModal).props("open")).toBe(true);
  });
});
