import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useOrganizations } from "./useOrganizations";
import { ApiError } from "@/api/client";
import { organizationsApi } from "@/api/modules/organizations";
import { useTenantStore } from "@/stores/tenant";
import type { PaginatedResponse } from "@/types/api";

const pageOf = <T>(results: T[], count = results.length): PaginatedResponse<T> => ({
  count,
  limit: 25,
  offset: 0,
  results,
});

const mockBranches = [
  {
    id: "branch-1",
    organization_id: "org-1",
    name: "Headquarters",
    code: "HQ",
    is_headquarters: true,
    is_active: true,
  },
];

const mockDepartments = [
  {
    id: "dept-1",
    organization_id: "org-1",
    branch_id: null,
    name: "Finance",
    code: "FIN",
    is_active: true,
  },
];

const mockMembers = [
  {
    membership_id: "mem-1",
    user_id: "user-1",
    username: "alice",
    email: "alice@example.org",
    role: "admin",
    status: "active",
    is_active: true,
  },
];

describe("useOrganizations composable", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const tenant = useTenantStore();
    tenant.selectOrganization("org-1");
    vi.restoreAllMocks();
  });

  it("loads branches, departments, and members", async () => {
    vi.spyOn(organizationsApi, "getBranches").mockResolvedValue(pageOf(mockBranches));
    vi.spyOn(organizationsApi, "getDepartments").mockResolvedValue(pageOf(mockDepartments));
    vi.spyOn(organizationsApi, "getMembers").mockResolvedValue(pageOf(mockMembers));

    const { branches, departments, members, isLoading, errorMessage, loadData } =
      useOrganizations();

    await loadData();

    expect(branches.value.length).toBe(1);
    expect(branches.value[0].name).toBe("Headquarters");
    expect(departments.value.length).toBe(1);
    expect(departments.value[0].code).toBe("FIN");
    expect(members.value.length).toBe(1);
    expect(members.value[0].username).toBe("alice");
    expect(isLoading.value).toBe(false);
    expect(errorMessage.value).toBeNull();
  });

  it("creates branch and refreshes state", async () => {
    const createSpy = vi
      .spyOn(organizationsApi, "createBranch")
      .mockResolvedValue({ branch_id: "branch-new" });
    vi.spyOn(organizationsApi, "getBranches").mockResolvedValue(pageOf([]));
    vi.spyOn(organizationsApi, "getDepartments").mockResolvedValue(pageOf([]));
    vi.spyOn(organizationsApi, "getMembers").mockResolvedValue(pageOf([]));

    const { createBranch, successMessage } = useOrganizations();

    await createBranch({ name: "Field Office North", code: "FO-N" });

    expect(createSpy).toHaveBeenCalledWith({ name: "Field Office North", code: "FO-N" });
    expect(successMessage.value).toBe('Branch "Field Office North" created successfully.');
  });

  it("creates department and refreshes state", async () => {
    const createSpy = vi
      .spyOn(organizationsApi, "createDepartment")
      .mockResolvedValue({ department_id: "dept-new" });
    vi.spyOn(organizationsApi, "getBranches").mockResolvedValue(pageOf([]));
    vi.spyOn(organizationsApi, "getDepartments").mockResolvedValue(pageOf([]));
    vi.spyOn(organizationsApi, "getMembers").mockResolvedValue(pageOf([]));

    const { createDepartment, successMessage } = useOrganizations();

    await createDepartment({ name: "Logistics", code: "LOG" });

    expect(createSpy).toHaveBeenCalledWith({ name: "Logistics", code: "LOG" });
    expect(successMessage.value).toBe('Department "Logistics" created successfully.');
  });

  it("adds, activates, suspends, and revokes members and refreshes state", async () => {
    const addSpy = vi
      .spyOn(organizationsApi, "addMember")
      .mockResolvedValue({ membership_id: "mem-2" });
    const activateSpy = vi
      .spyOn(organizationsApi, "activateMember")
      .mockResolvedValue({ membership_id: "mem-2", status: "active" });
    const suspendSpy = vi
      .spyOn(organizationsApi, "suspendMember")
      .mockResolvedValue({ membership_id: "mem-2", status: "suspended" });
    const revokeSpy = vi
      .spyOn(organizationsApi, "revokeMember")
      .mockResolvedValue({ membership_id: "mem-2", status: "revoked" });

    vi.spyOn(organizationsApi, "getBranches").mockResolvedValue(pageOf([]));
    vi.spyOn(organizationsApi, "getDepartments").mockResolvedValue(pageOf([]));
    vi.spyOn(organizationsApi, "getMembers").mockResolvedValue(pageOf(mockMembers));

    const { addMember, activateMember, suspendMember, revokeMember, successMessage } =
      useOrganizations();

    await addMember({ user_id: "550e8400-e29b-41d4-a716-446655440000", role: "staff" });
    expect(addSpy).toHaveBeenCalledWith({
      user_id: "550e8400-e29b-41d4-a716-446655440000",
      role: "staff",
    });
    expect(successMessage.value).toBe("Member added to organization.");

    await suspendMember("mem-2");
    expect(suspendSpy).toHaveBeenCalledWith("mem-2");
    expect(successMessage.value).toBe("Membership suspended.");

    await activateMember("mem-2");
    expect(activateSpy).toHaveBeenCalledWith("mem-2");
    expect(successMessage.value).toBe("Membership activated.");

    await revokeMember("mem-2");
    expect(revokeSpy).toHaveBeenCalledWith("mem-2");
    expect(successMessage.value).toBe("Membership revoked.");
  });

  it("populates fieldErrors on ApiError failure and clears them in clearMessages", async () => {
    vi.spyOn(organizationsApi, "createBranch").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Branch validation failed.",
        details: [{ field: "code", message: "Branch code already exists.", code: "unique" }],
      })
    );

    const { createBranch, errorMessage, fieldErrors, clearMessages } = useOrganizations();

    await expect(createBranch({ name: "North", code: "HQ" })).rejects.toThrow(
      "Branch validation failed."
    );
    expect(errorMessage.value).toBe("Branch validation failed.");
    expect(fieldErrors.value).toEqual({ code: "Branch code already exists." });

    clearMessages();
    expect(errorMessage.value).toBeNull();
    expect(fieldErrors.value).toEqual({});
  });

  it("supports server pagination and filters for branches", async () => {
    const spy = vi
      .spyOn(organizationsApi, "getBranches")
      .mockResolvedValue({ count: 30, limit: 25, offset: 25, results: mockBranches });

    const { branchesPagination } = useOrganizations("branches");
    await branchesPagination.setPage(2);
    expect(spy).toHaveBeenLastCalledWith({ limit: 25, offset: 25 });
    expect(branchesPagination.totalItems).toBe(30);

    await branchesPagination.setFilters({ search: "HQ" });
    expect(spy).toHaveBeenLastCalledWith({ search: "HQ", limit: 25, offset: 0 });
    expect(branchesPagination.page).toBe(1);
  });
});
