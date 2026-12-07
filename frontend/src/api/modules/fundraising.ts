import { api, buildQueryString } from "../client";
import type {
  CreateDonorPayload,
  CreateGrantPayload,
  Donation,
  Donor,
  Grant,
  RecordDonationPayload,
} from "@/types/fundraising";

export interface ListDonorsParams {
  donor_type?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export interface ListGrantsParams {
  donor_id?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export interface ListDonationsParams {
  donor_id?: string;
  payment_method?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export const fundraisingApi = {
  async getDonors(params?: ListDonorsParams): Promise<Donor[]> {
    return api.get<Donor[]>(`/api/v1/fundraising/donors/${buildQueryString(params)}`);
  },

  async createDonor(data: CreateDonorPayload): Promise<{ donor_id: string }> {
    return api.post<{ donor_id: string }>("/api/v1/fundraising/donors/", data);
  },

  async getGrants(params?: ListGrantsParams): Promise<Grant[]> {
    return api.get<Grant[]>(`/api/v1/fundraising/grants/${buildQueryString(params)}`);
  },

  async getGrant(id: string): Promise<Grant> {
    return api.get<Grant>(`/api/v1/fundraising/grants/${id}/`);
  },

  async createGrant(data: CreateGrantPayload): Promise<{ grant_id: string }> {
    return api.post<{ grant_id: string }>("/api/v1/fundraising/grants/", data);
  },

  async awardGrant(id: string, notes?: string): Promise<{ grant_id: string; status: string }> {
    return api.post(`/api/v1/fundraising/grants/${id}/award/`, { notes: notes || "" });
  },

  async activateGrant(id: string, notes?: string): Promise<{ grant_id: string; status: string }> {
    return api.post(`/api/v1/fundraising/grants/${id}/activate/`, { notes: notes || "" });
  },

  async closeGrant(id: string, reason?: string): Promise<{ grant_id: string; status: string }> {
    return api.post(`/api/v1/fundraising/grants/${id}/close/`, { reason: reason || "" });
  },

  async getDonations(params?: ListDonationsParams): Promise<Donation[]> {
    return api.get<Donation[]>(`/api/v1/fundraising/donations/${buildQueryString(params)}`);
  },

  async recordDonation(data: RecordDonationPayload): Promise<{ donation_id: string }> {
    return api.post<{ donation_id: string }>("/api/v1/fundraising/donations/", data);
  },
};
