import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  CreateProgramPayload,
  CreateProjectActivityPayload,
  CreateProjectPayload,
  Program,
  ProgramDetail,
  Project,
  ProjectActivity,
  ProjectActivityDetail,
  ProjectDetail,
  UpdateProgramPayload,
  UpdateProjectActivityPayload,
  UpdateProjectPayload,
} from "@/types/program";

export type ListProgramsParams = ApiQuery<"v1_programs_list">;

export type ListProjectsParams = ApiQuery<"v1_programs_projects_list">;

export type ListProjectActivitiesParams = ApiQuery<"v1_programs_project_activities_list">;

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

  async getProjectActivities(
    params?: ListProjectActivitiesParams
  ): Promise<PaginatedResponse<ProjectActivity>> {
    return api.get<PaginatedResponse<ProjectActivity>>(
      `/api/v1/programs/project-activities/${buildQueryString(params)}`
    );
  },

  async getProjectActivity(id: string): Promise<ProjectActivityDetail> {
    return api.get<ProjectActivityDetail>(`/api/v1/programs/project-activities/${id}/`);
  },

  async createProjectActivity(
    data: CreateProjectActivityPayload
  ): Promise<ApiSchema<"CreateProjectActivityResponse">> {
    return api.post<ApiSchema<"CreateProjectActivityResponse">>(
      "/api/v1/programs/project-activities/",
      data
    );
  },

  async updateProjectActivity(
    id: string,
    data: UpdateProjectActivityPayload
  ): Promise<ApiSchema<"UpdateProjectActivityResponse">> {
    return api.patch<ApiSchema<"UpdateProjectActivityResponse">>(
      `/api/v1/programs/project-activities/${id}/`,
      data
    );
  },
};
