import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import { organizationsApi } from "@/api/modules/organizations";
import type {
  AddMemberPayload,
  CreateBranchPayload,
  CreateDepartmentPayload,
  ListBranchesParams,
  ListDepartmentsParams,
  ListMembersParams,
} from "@/api/modules/organizations";
import { usePaginatedList } from "@/composables/useServerPagination";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { emptyPage } from "@/types/api";
import type { Branch, Department, Member } from "@/types/organization";

export type OrganizationsScope = "all" | "branches" | "departments" | "members";

export function useOrganizations(scope: OrganizationsScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string>>({});
  const successMessage = ref<string | null>(null);

  const pageHooks = {
    enabled: () => Boolean(tenantStore.currentOrganizationId),
    onStart: () => {
      isLoading.value = true;
      errorMessage.value = null;
      fieldErrors.value = {};
    },
    onError: (err: unknown) => {
      const parsed = parseApiError(err, "Failed to load organizational data.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    },
    onFinally: () => {
      isLoading.value = false;
    },
  };

  const branchList = usePaginatedList<Branch, ListBranchesParams>(
    (params) => organizationsApi.getBranches(params).catch(() => emptyPage()),
    pageHooks
  );
  const departmentList = usePaginatedList<Department, ListDepartmentsParams>(
    (params) => organizationsApi.getDepartments(params).catch(() => emptyPage()),
    pageHooks
  );
  const memberList = usePaginatedList<Member, ListMembersParams>(
    (params) => organizationsApi.getMembers(params).catch(() => emptyPage()),
    pageHooks
  );

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needBranches = scope === "all" || scope === "branches";
    const needDepartments = scope === "all" || scope === "departments";
    const needMembers = scope === "all" || scope === "members";

    try {
      await Promise.all([
        needBranches ? branchList.load(true) : Promise.resolve(),
        needDepartments ? departmentList.load(true) : Promise.resolve(),
        needMembers ? memberList.load(true) : Promise.resolve(),
      ]);
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load organizational data.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    } finally {
      isLoading.value = false;
    }
  }

  async function runAction<T>(
    action: () => Promise<T>,
    successMsg: string,
    fallbackError: string
  ): Promise<T> {
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};
    successMessage.value = null;

    try {
      const res = await action();
      successMessage.value = successMsg;
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const parsed = parseApiError(err, fallbackError);
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  function createBranch(payload: CreateBranchPayload) {
    return runAction(
      () => organizationsApi.createBranch(payload),
      `Branch "${payload.name}" created successfully.`,
      "Failed to create branch."
    );
  }

  function createDepartment(payload: CreateDepartmentPayload) {
    return runAction(
      () => organizationsApi.createDepartment(payload),
      `Department "${payload.name}" created successfully.`,
      "Failed to create department."
    );
  }

  function addMember(payload: AddMemberPayload) {
    return runAction(
      () => organizationsApi.addMember(payload),
      "Member added to organization.",
      "Failed to add member."
    );
  }

  function activateMember(membershipId: string) {
    return runAction(
      () => organizationsApi.activateMember(membershipId),
      "Membership activated.",
      "Failed to activate membership."
    );
  }

  function suspendMember(membershipId: string) {
    return runAction(
      () => organizationsApi.suspendMember(membershipId),
      "Membership suspended.",
      "Failed to suspend membership."
    );
  }

  function revokeMember(membershipId: string) {
    return runAction(
      () => organizationsApi.revokeMember(membershipId),
      "Membership revoked.",
      "Failed to revoke membership."
    );
  }

  function clearMessages() {
    errorMessage.value = null;
    fieldErrors.value = {};
    successMessage.value = null;
  }

  watch(
    () => tenantStore.currentOrganizationId,
    () => {
      branchList.resetPage();
      departmentList.resetPage();
      memberList.resetPage();
      void loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void loadData();
    });
  }

  return {
    branches: branchList.items,
    branchesLoaded: branchList.hasLoaded,
    branchesPagination: branchList.pagination,
    departments: departmentList.items,
    departmentsLoaded: departmentList.hasLoaded,
    departmentsPagination: departmentList.pagination,
    members: memberList.items,
    membersLoaded: memberList.hasLoaded,
    membersPagination: memberList.pagination,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    createBranch,
    createDepartment,
    addMember,
    activateMember,
    suspendMember,
    revokeMember,
    clearMessages,
  };
}
