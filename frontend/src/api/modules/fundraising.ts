import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  CreateDonorPayload,
  CreateGrantPayload,
  Donation,
  Donor,
  Grant,
  RecordDonationPayload,
} from "@/types/fundraising";

export type ListDonorsParams = ApiQuery<"v1_fundraising_donors_list">;

export type ListGrantsParams = ApiQuery<"v1_fundraising_grants_list">;

export type ListDonationsParams = ApiQuery<"v1_fundraising_donations_list">;

export const fundraisingApi = {
  async getDonors(params?: ListDonorsParams): Promise<PaginatedResponse<Donor>> {
    return api.get<PaginatedResponse<Donor>>(
      `/api/v1/fundraising/donors/${buildQueryString(params)}`
    );
  },

  async getDonor(id: string): Promise<Donor> {
    return api.get<Donor>(`/api/v1/fundraising/donors/${id}/`);
  },

  async createDonor(data: CreateDonorPayload): Promise<ApiSchema<"CreateDonorResponse">> {
    return api.post<ApiSchema<"CreateDonorResponse">>("/api/v1/fundraising/donors/", data);
  },

  async getGrants(params?: ListGrantsParams): Promise<PaginatedResponse<Grant>> {
    return api.get<PaginatedResponse<Grant>>(
      `/api/v1/fundraising/grants/${buildQueryString(params)}`
    );
  },

  async getGrant(id: string): Promise<Grant> {
    return api.get<Grant>(`/api/v1/fundraising/grants/${id}/`);
  },

  async createGrant(data: CreateGrantPayload): Promise<ApiSchema<"CreateGrantResponse">> {
    return api.post<ApiSchema<"CreateGrantResponse">>("/api/v1/fundraising/grants/", data);
  },

  async awardGrant(id: string, notes?: string): Promise<ApiSchema<"AwardGrantResponse">> {
    const body: ApiSchema<"GrantTransitionRequestRequest"> = { notes: notes || "" };
    return api.post<ApiSchema<"AwardGrantResponse">>(`/api/v1/fundraising/grants/${id}/award/`, body);
  },

  async activateGrant(id: string, notes?: string): Promise<ApiSchema<"ActivateGrantResponse">> {
    const body: ApiSchema<"GrantTransitionRequestRequest"> = { notes: notes || "" };
    return api.post<ApiSchema<"ActivateGrantResponse">>(
      `/api/v1/fundraising/grants/${id}/activate/`,
      body
    );
  },

  async closeGrant(id: string, reason?: string): Promise<ApiSchema<"CloseGrantResponse">> {
    const body: ApiSchema<"CloseGrantRequestRequest"> = { reason: reason || "" };
    return api.post<ApiSchema<"CloseGrantResponse">>(`/api/v1/fundraising/grants/${id}/close/`, body);
  },

  async getDonations(params?: ListDonationsParams): Promise<PaginatedResponse<Donation>> {
    return api.get<PaginatedResponse<Donation>>(
      `/api/v1/fundraising/donations/${buildQueryString(params)}`
    );
  },

  async recordDonation(data: RecordDonationPayload): Promise<ApiSchema<"RecordDonationResponse">> {
    return api.post<ApiSchema<"RecordDonationResponse">>("/api/v1/fundraising/donations/", data);
  },
};
