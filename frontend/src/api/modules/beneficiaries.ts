import { api, buildQueryString } from "../client";
import type {
  Beneficiary,
  RecordDeliveryPayload,
  RegisterBeneficiaryPayload,
  ServiceDelivery,
} from "@/types/beneficiary";

export interface ListBeneficiariesParams {
  status?: string;
  beneficiary_type?: string;
  limit?: number;
  offset?: number;
}

export interface ListDeliveriesParams {
  beneficiary_id?: string;
  program_id?: string;
  limit?: number;
  offset?: number;
}

export const beneficiariesApi = {
  async getBeneficiaries(params?: ListBeneficiariesParams): Promise<Beneficiary[]> {
    return api.get<Beneficiary[]>(`/api/v1/beneficiaries/${buildQueryString(params)}`);
  },

  async getBeneficiary(id: string): Promise<Beneficiary> {
    return api.get<Beneficiary>(`/api/v1/beneficiaries/${id}/`);
  },

  async registerBeneficiary(data: RegisterBeneficiaryPayload): Promise<{ beneficiary_id: string }> {
    return api.post<{ beneficiary_id: string }>("/api/v1/beneficiaries/", data);
  },

  async getDeliveries(params?: ListDeliveriesParams): Promise<ServiceDelivery[]> {
    return api.get<ServiceDelivery[]>(`/api/v1/beneficiaries/deliveries/${buildQueryString(params)}`);
  },

  async recordDelivery(data: RecordDeliveryPayload): Promise<{ delivery_id: string }> {
    return api.post<{ delivery_id: string }>("/api/v1/beneficiaries/deliveries/", data);
  },
};
