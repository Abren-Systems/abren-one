import { api, buildQueryString } from "../client";
import type {
  Activity,
  CreateActivityPayload,
  CreateProgramPayload,
  CreateProjectPayload,
  Program,
  Project,
} from "@/types/program";

export interface ListProgramsParams {
  status?: string;
  limit?: number;
  offset?: number;
}

export interface ListProjectsParams {
  program_id?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export interface ListActivitiesParams {
  project_id?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export const programsApi = {
  async getPrograms(params?: ListProgramsParams): Promise<Program[]> {
    return api.get<Program[]>(`/api/v1/programs/${buildQueryString(params)}`);
  },

  async getProgram(id: string): Promise<Program> {
    return api.get<Program>(`/api/v1/programs/${id}/`);
  },

  async createProgram(data: CreateProgramPayload): Promise<{ program_id: string }> {
    return api.post<{ program_id: string }>("/api/v1/programs/", data);
  },

  async getProjects(params?: ListProjectsParams): Promise<Project[]> {
    return api.get<Project[]>(`/api/v1/programs/projects/${buildQueryString(params)}`);
  },

  async createProject(data: CreateProjectPayload): Promise<{ project_id: string }> {
    return api.post<{ project_id: string }>("/api/v1/programs/projects/", data);
  },

  async getActivities(params?: ListActivitiesParams): Promise<Activity[]> {
    return api.get<Activity[]>(`/api/v1/programs/activities/${buildQueryString(params)}`);
  },

  async createActivity(data: CreateActivityPayload): Promise<{ activity_id: string }> {
    return api.post<{ activity_id: string }>("/api/v1/programs/activities/", data);
  },
};
