import { api, buildQueryString } from "../client";
import type { Branch, Department, Member } from "@/types/organization";

export interface CreateBranchPayload {
  name: string;
  code: string;
  is_headquarters?: boolean;
}

export interface CreateDepartmentPayload {
  name: string;
  code: string;
  branch_id?: string | null;
}

export interface ListBranchesParams {
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

export interface ListDepartmentsParams {
  branch_id?: string;
  limit?: number;
  offset?: number;
}

export interface ListMembersParams {
  role?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export const organizationsApi = {
  async getBranches(params?: ListBranchesParams): Promise<Branch[]> {
    return api.get<Branch[]>(`/api/v1/organizations/branches/${buildQueryString(params)}`);
  },

  async createBranch(data: CreateBranchPayload): Promise<{ branch_id: string }> {
    return api.post<{ branch_id: string }>("/api/v1/organizations/branches/", data);
  },

  async getDepartments(params?: ListDepartmentsParams): Promise<Department[]> {
    return api.get<Department[]>(`/api/v1/organizations/departments/${buildQueryString(params)}`);
  },

  async createDepartment(data: CreateDepartmentPayload): Promise<{ department_id: string }> {
    return api.post<{ department_id: string }>("/api/v1/organizations/departments/", data);
  },

  async getMembers(params?: ListMembersParams): Promise<Member[]> {
    return api.get<Member[]>(`/api/v1/organizations/members/${buildQueryString(params)}`);
  },
};
