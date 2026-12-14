import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  Activity,
  ActivityDetail,
  CreateActivityPayload,
  CreateProgramPayload,
  CreateProjectPayload,
  Program,
  ProgramDetail,
  Project,
  ProjectDetail,
  UpdateActivityPayload,
  UpdateProgramPayload,
  UpdateProjectPayload,
} from "@/types/program";

export type ListProgramsParams = ApiQuery<"v1_programs_list">;

export type ListProjectsParams = ApiQuery<"v1_programs_projects_list">;

export type ListActivitiesParams = ApiQuery<"v1_programs_activities_list">;

export const programsApi = {
  async getPrograms(params?: ListProgramsParams): Promise<PaginatedResponse<Program>> {
    return api.get<PaginatedResponse<Program>>(`/api/v1/programs/${buildQueryString(params)}`);
  },

  async getProgram(id: string): Promise<ProgramDetail> {
    return api.get<ProgramDetail>(`/api/v1/programs/${id}/`);
  },

  async createProgram(data: CreateProgramPayload): Promise<ApiSchema<"CreateProgramResponse">> {
    return api.post<ApiSchema<"CreateProgramResponse">>("/api/v1/programs/", data);
  },

  async updateProgram(
    id: string,
    data: UpdateProgramPayload
  ): Promise<ApiSchema<"UpdateProgramResponse">> {
    return api.patch<ApiSchema<"UpdateProgramResponse">>(`/api/v1/programs/${id}/`, data);
  },

  async getProjects(params?: ListProjectsParams): Promise<PaginatedResponse<Project>> {
    return api.get<PaginatedResponse<Project>>(
      `/api/v1/programs/projects/${buildQueryString(params)}`
    );
  },

  async getProject(id: string): Promise<ProjectDetail> {
    return api.get<ProjectDetail>(`/api/v1/programs/projects/${id}/`);
  },

  async createProject(data: CreateProjectPayload): Promise<ApiSchema<"CreateProjectResponse">> {
    return api.post<ApiSchema<"CreateProjectResponse">>("/api/v1/programs/projects/", data);
  },

  async updateProject(
    id: string,
    data: UpdateProjectPayload
  ): Promise<ApiSchema<"UpdateProjectResponse">> {
    return api.patch<ApiSchema<"UpdateProjectResponse">>(
      `/api/v1/programs/projects/${id}/`,
      data
    );
  },

  async getActivities(params?: ListActivitiesParams): Promise<PaginatedResponse<Activity>> {
    return api.get<PaginatedResponse<Activity>>(
      `/api/v1/programs/activities/${buildQueryString(params)}`
    );
  },

  async getActivity(id: string): Promise<ActivityDetail> {
    return api.get<ActivityDetail>(`/api/v1/programs/activities/${id}/`);
  },

  async createActivity(data: CreateActivityPayload): Promise<ApiSchema<"CreateActivityResponse">> {
    return api.post<ApiSchema<"CreateActivityResponse">>("/api/v1/programs/activities/", data);
  },

  async updateActivity(
    id: string,
    data: UpdateActivityPayload
  ): Promise<ApiSchema<"UpdateActivityResponse">> {
    return api.patch<ApiSchema<"UpdateActivityResponse">>(
      `/api/v1/programs/activities/${id}/`,
      data
    );
  },
};
