import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema } from "@/types/api";
import type {
  Activity,
  CreateActivityPayload,
  CreateProgramPayload,
  CreateProjectPayload,
  Program,
  ProgramDetail,
  Project,
} from "@/types/program";

export type ListProgramsParams = ApiQuery<"v1_programs_list">;

export type ListProjectsParams = ApiQuery<"v1_programs_projects_list">;

export type ListActivitiesParams = ApiQuery<"v1_programs_activities_list">;

export const programsApi = {
  async getPrograms(params?: ListProgramsParams): Promise<Program[]> {
    return api.get<Program[]>(`/api/v1/programs/${buildQueryString(params)}`);
  },

  async getProgram(id: string): Promise<ProgramDetail> {
    return api.get<ProgramDetail>(`/api/v1/programs/${id}/`);
  },

  async createProgram(data: CreateProgramPayload): Promise<ApiSchema<"CreateProgramResponse">> {
    return api.post<ApiSchema<"CreateProgramResponse">>("/api/v1/programs/", data);
  },

  async getProjects(params?: ListProjectsParams): Promise<Project[]> {
    return api.get<Project[]>(`/api/v1/programs/projects/${buildQueryString(params)}`);
  },

  async createProject(data: CreateProjectPayload): Promise<ApiSchema<"CreateProjectResponse">> {
    return api.post<ApiSchema<"CreateProjectResponse">>("/api/v1/programs/projects/", data);
  },

  async getActivities(params?: ListActivitiesParams): Promise<Activity[]> {
    return api.get<Activity[]>(`/api/v1/programs/activities/${buildQueryString(params)}`);
  },

  async createActivity(data: CreateActivityPayload): Promise<ApiSchema<"CreateActivityResponse">> {
    return api.post<ApiSchema<"CreateActivityResponse">>("/api/v1/programs/activities/", data);
  },
};
