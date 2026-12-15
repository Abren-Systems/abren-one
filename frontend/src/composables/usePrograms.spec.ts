import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { usePrograms } from "./usePrograms";
import { ApiError } from "@/api/client";
import { programsApi } from "@/api/modules/programs";
import { useTenantStore } from "@/stores/tenant";
import type { PaginatedResponse } from "@/types/api";

const pageOf = <T>(results: T[], count = results.length): PaginatedResponse<T> => ({
  count,
  limit: 25,
  offset: 0,
  results,
});

const mockPrograms = [
  {
    id: "prog-1",
    organization_id: "org-1",
    name: "Health & Nutrition Response",
    description: "Multi-year health program",
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    is_active: true,
    status: "active",
  },
];

const mockProjects = [
  {
    id: "proj-1",
    organization_id: "org-1",
    program_id: "prog-1",
    name: "WASH Infrastructure",
    description: "Water and sanitation",
    budget_currency: "USD",
    status: "active",
  },
];

const mockProjectActivities = [
  {
    id: "act-1",
    organization_id: "org-1",
    project_id: "proj-1",
    name: "Borehole Drilling",
    status: "planned",
  },
];

describe("usePrograms composable", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const tenant = useTenantStore();
    tenant.selectOrganization("org-1");
    vi.restoreAllMocks();
  });

  it("loads programs, projects, and project activities", async () => {
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf(mockPrograms));
    vi.spyOn(programsApi, "getProjects").mockResolvedValue(pageOf(mockProjects));
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue(pageOf(mockProjectActivities));

    const { programs, projects, projectActivities, isLoading, errorMessage, loadData } =
      usePrograms();

    await loadData();

    expect(programs.value.length).toBe(1);
    expect(programs.value[0].name).toBe("Health & Nutrition Response");
    expect(projects.value.length).toBe(1);
    expect(projects.value[0].name).toBe("WASH Infrastructure");
    expect(projectActivities.value.length).toBe(1);
    expect(projectActivities.value[0].name).toBe("Borehole Drilling");
    expect(isLoading.value).toBe(false);
    expect(errorMessage.value).toBeNull();
  });

  it("creates program and refreshes state", async () => {
    const createSpy = vi
      .spyOn(programsApi, "createProgram")
      .mockResolvedValue({ program_id: "prog-new" });
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjects").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue(pageOf([]));

    const { createProgram, successMessage } = usePrograms();

    await createProgram({
      name: "Emergency Relief",
      description: "Rapid response",
      start_date: "2026-06-01",
      end_date: null,
    });

    expect(createSpy).toHaveBeenCalledWith({
      name: "Emergency Relief",
      description: "Rapid response",
      start_date: "2026-06-01",
      end_date: null,
    });
    expect(successMessage.value).toBe('Program "Emergency Relief" created successfully.');
  });

  it("creates project and refreshes state", async () => {
    const createSpy = vi
      .spyOn(programsApi, "createProject")
      .mockResolvedValue({ project_id: "proj-new" });
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjects").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue(pageOf([]));

    const { createProject, successMessage } = usePrograms();

    await createProject({
      program_id: "prog-1",
      name: "WASH Infrastructure",
      description: "Water systems",
    });

    expect(createSpy).toHaveBeenCalled();
    expect(successMessage.value).toBe('Project "WASH Infrastructure" created successfully.');
  });

  it("creates project activity and refreshes state", async () => {
    const createSpy = vi
      .spyOn(programsApi, "createProjectActivity")
      .mockResolvedValue({ activity_id: "act-new" });
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjects").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue(pageOf([]));

    const { createProjectActivity, successMessage } = usePrograms();

    await createProjectActivity({
      project_id: "proj-1",
      name: "Borehole Drilling",
    });

    expect(createSpy).toHaveBeenCalled();
    expect(successMessage.value).toBe('Activity "Borehole Drilling" created successfully.');
  });

  it("createProgram throws and sets errorMessage and fieldErrors on failure", async () => {
    vi.spyOn(programsApi, "createProgram").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "name", message: "Invalid program name", code: "invalid" }],
      })
    );

    const { createProgram, errorMessage, fieldErrors, clearMessages } = usePrograms();

    await expect(
      createProgram({ name: "Bad", description: undefined, start_date: null, end_date: null })
    ).rejects.toThrow("Validation failed.");
    expect(errorMessage.value).toBe("Validation failed.");
    expect(fieldErrors.value).toEqual({ name: "Invalid program name" });

    clearMessages();
    expect(errorMessage.value).toBeNull();
    expect(fieldErrors.value).toEqual({});
  });

  it("supports server pagination and filters for programs", async () => {
    const spy = vi
      .spyOn(programsApi, "getPrograms")
      .mockResolvedValue({ count: 50, limit: 25, offset: 25, results: mockPrograms });

    const { programsPagination } = usePrograms("programs");
    await programsPagination.setPage(2);
    expect(spy).toHaveBeenLastCalledWith({ limit: 25, offset: 25 });
    expect(programsPagination.totalItems).toBe(50);

    await programsPagination.setFilters({ search: "health" });
    expect(spy).toHaveBeenLastCalledWith({ search: "health", limit: 25, offset: 0 });
  });

  it("updates program, project, and project activity records", async () => {
    const progSpy = vi
      .spyOn(programsApi, "updateProgram")
      .mockResolvedValue({ program_id: "prog-1", status: "active" });
    const projSpy = vi
      .spyOn(programsApi, "updateProject")
      .mockResolvedValue({ project_id: "proj-1", status: "in_progress" });
    const actSpy = vi
      .spyOn(programsApi, "updateProjectActivity")
      .mockResolvedValue({ activity_id: "act-1", status: "completed" });
    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjects").mockResolvedValue(pageOf([]));
    vi.spyOn(programsApi, "getProjectActivities").mockResolvedValue(pageOf([]));

    const { updateProgram, updateProject, updateProjectActivity, successMessage } = usePrograms();

    await updateProgram("prog-1", { name: "WASH II", status: "active" });
    expect(progSpy).toHaveBeenCalledWith("prog-1", { name: "WASH II", status: "active" });
    expect(successMessage.value).toBe("Program updated successfully.");

    await updateProject("proj-1", { name: "Wells II", status: "in_progress" });
    expect(projSpy).toHaveBeenCalledWith("proj-1", { name: "Wells II", status: "in_progress" });
    expect(successMessage.value).toBe("Project updated successfully.");

    await updateProjectActivity("act-1", { status: "completed" });
    expect(actSpy).toHaveBeenCalledWith("act-1", { status: "completed" });
    expect(successMessage.value).toBe("Activity updated successfully.");
  });
});
