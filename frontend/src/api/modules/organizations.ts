import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type { Branch, Department, Member, OrganizationDetail } from "@/types/organization";

export type CreateBranchPayload = ApiSchema<"CreateBranchRequestRequest">;

export type CreateDepartmentPayload = ApiSchema<"CreateDepartmentRequestRequest">;

export type AddMemberPayload = ApiSchema<"AddMemberRequestRequest">;

export type ListBranchesParams = ApiQuery<"v1_organizations_branches_list">;

export type ListDepartmentsParams = ApiQuery<"v1_organizations_departments_list">;

export type ListMembersParams = ApiQuery<"v1_organizations_members_list">;

export const organizationsApi = {
  async getCurrentOrganization(): Promise<OrganizationDetail> {
    return api.get<OrganizationDetail>("/api/v1/organizations/current/");
  },

  async getBranches(params?: ListBranchesParams): Promise<PaginatedResponse<Branch>> {
    return api.get<PaginatedResponse<Branch>>(
      `/api/v1/organizations/branches/${buildQueryString(params)}`
    );
  },

  async createBranch(data: CreateBranchPayload): Promise<ApiSchema<"CreateBranchResponse">> {
    return api.post<ApiSchema<"CreateBranchResponse">>("/api/v1/organizations/branches/", data);
  },

  async getDepartments(params?: ListDepartmentsParams): Promise<PaginatedResponse<Department>> {
    return api.get<PaginatedResponse<Department>>(
      `/api/v1/organizations/departments/${buildQueryString(params)}`
    );
  },

  async getDepartment(id: string): Promise<Department> {
    return api.get<Department>(`/api/v1/organizations/departments/${id}/`);
  },

  async createDepartment(
    data: CreateDepartmentPayload
  ): Promise<ApiSchema<"CreateDepartmentResponse">> {
    return api.post<ApiSchema<"CreateDepartmentResponse">>("/api/v1/organizations/departments/", data);
  },

  async getMembers(params?: ListMembersParams): Promise<PaginatedResponse<Member>> {
    return api.get<PaginatedResponse<Member>>(
      `/api/v1/organizations/members/${buildQueryString(params)}`
    );
  },

  async addMember(data: AddMemberPayload): Promise<ApiSchema<"AddMemberResponse">> {
    return api.post<ApiSchema<"AddMemberResponse">>("/api/v1/organizations/members/", data);
  },

  async activateMember(membershipId: string): Promise<ApiSchema<"ActivateMemberResponse">> {
    return api.post<ApiSchema<"ActivateMemberResponse">>(
      `/api/v1/organizations/members/${membershipId}/activate/`,
      {}
    );
  },

  async suspendMember(membershipId: string): Promise<ApiSchema<"SuspendMemberResponse">> {
    return api.post<ApiSchema<"SuspendMemberResponse">>(
      `/api/v1/organizations/members/${membershipId}/suspend/`,
      {}
    );
  },

  async revokeMember(membershipId: string): Promise<ApiSchema<"RevokeMemberResponse">> {
    return api.post<ApiSchema<"RevokeMemberResponse">>(
      `/api/v1/organizations/members/${membershipId}/revoke/`,
      {}
    );
  },
};
