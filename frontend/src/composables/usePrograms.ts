import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import {
  programsApi,
  type ListProgramsParams,
  type ListProjectActivitiesParams,
  type ListProjectsParams,
} from "@/api/modules/programs";
import { usePaginatedList } from "@/composables/useServerPagination";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import type {
  CreateProgramPayload,
  CreateProjectActivityPayload,
  CreateProjectPayload,
  Program,
  Project,
  ProjectActivity,
  UpdateProgramPayload,
  UpdateProjectActivityPayload,
  UpdateProjectPayload,
} from "@/types/program";

export type ProgramsScope = "all" | "programs" | "projects" | "project_activities";

export function usePrograms(scope: ProgramsScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const programLookups = ref<Program[]>([]);
  const projectLookups = ref<Project[]>([]);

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
      const parsed = parseApiError(err, "Failed to load program hierarchy.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    },
    onFinally: () => {
      isLoading.value = false;
    },
  };

  const programList = usePaginatedList<Program, ListProgramsParams>(
    (params) => programsApi.getPrograms(params),
    pageHooks
  );
  const projectList = usePaginatedList<Project, ListProjectsParams>(
    (params) => programsApi.getProjects(params),
    pageHooks
  );
  const projectActivityList = usePaginatedList<ProjectActivity, ListProjectActivitiesParams>(
    (params) => programsApi.getProjectActivities(params),
    pageHooks
  );

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needProgramTable = scope === "all" || scope === "programs";
    const needProgramLookups = scope === "projects";
    const needProjectTable = scope === "all" || scope === "projects";
    const needProjectLookups = scope === "project_activities";
    const needActivities = scope === "all" || scope === "project_activities";

    try {
      const [progLookupRes, projLookupRes] = await Promise.all([
        needProgramLookups
          ? lookupsStore.resolve("programs", () =>
              programsApi
                .getPrograms({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needProjectLookups
          ? lookupsStore.resolve("projects", () =>
              programsApi
                .getProjects({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needProgramTable ? programList.load(true) : Promise.resolve(),
        needProjectTable ? projectList.load(true) : Promise.resolve(),
        needActivities ? projectActivityList.load(true) : Promise.resolve(),
      ]);
      if (progLookupRes !== null) programLookups.value = progLookupRes;
      if (projLookupRes !== null) projectLookups.value = projLookupRes;
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load program hierarchy.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    } finally {
      isLoading.value = false;
    }
  }

  async function runMutation<T>(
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

  function createProgram(payload: CreateProgramPayload) {
    return runMutation(
      async () => {
        const res = await programsApi.createProgram(payload);
        lookupsStore.invalidate("programs");
        return res;
      },
      `Program "${payload.name}" created successfully.`,
      "Failed to create program."
    );
  }

  function updateProgram(id: string, payload: UpdateProgramPayload) {
    return runMutation(
      async () => {
        const res = await programsApi.updateProgram(id, payload);
        lookupsStore.invalidate("programs");
        return res;
      },
      "Program updated successfully.",
      "Failed to update program."
    );
  }

  function createProject(payload: CreateProjectPayload) {
    return runMutation(
      async () => {
        const res = await programsApi.createProject(payload);
        lookupsStore.invalidate("projects");
        return res;
      },
      `Project "${payload.name}" created successfully.`,
      "Failed to create project."
    );
  }

  function updateProject(id: string, payload: UpdateProjectPayload) {
    return runMutation(
      async () => {
        const res = await programsApi.updateProject(id, payload);
        lookupsStore.invalidate("projects");
        return res;
      },
      "Project updated successfully.",
      "Failed to update project."
    );
  }

  function createProjectActivity(payload: CreateProjectActivityPayload) {
    return runMutation(
      () => programsApi.createProjectActivity(payload),
      `Activity "${payload.name}" created successfully.`,
      "Failed to create activity."
    );
  }

  function updateProjectActivity(id: string, payload: UpdateProjectActivityPayload) {
    return runMutation(
      () => programsApi.updateProjectActivity(id, payload),
      "Activity updated successfully.",
      "Failed to update activity."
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
      programList.resetPage();
      projectList.resetPage();
      projectActivityList.resetPage();
      void loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void loadData();
    });
  }

  return {
    programs: scope === "projects" ? programLookups : programList.items,
    programsLoaded: programList.hasLoaded,
    programsPagination: programList.pagination,
    projects: scope === "project_activities" ? projectLookups : projectList.items,
    projectsLoaded: projectList.hasLoaded,
    projectsPagination: projectList.pagination,
    projectActivities: projectActivityList.items,
    projectActivitiesLoaded: projectActivityList.hasLoaded,
    projectActivitiesPagination: projectActivityList.pagination,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    createProgram,
    updateProgram,
    createProject,
    updateProject,
    createProjectActivity,
    updateProjectActivity,
    clearMessages,
  };
}
