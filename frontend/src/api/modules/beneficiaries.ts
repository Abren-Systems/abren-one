import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  Beneficiary,
  BeneficiaryDetail,
  RecordDeliveryPayload,
  RegisterBeneficiaryPayload,
  ServiceDelivery,
  UpdateBeneficiaryPayload,
} from "@/types/beneficiary";

export type ListBeneficiariesParams = ApiQuery<"v1_beneficiaries_list">;

export type ListDeliveriesParams = ApiQuery<"v1_beneficiaries_deliveries_list">;

export const beneficiariesApi = {
  async getBeneficiaries(
    params?: ListBeneficiariesParams
  ): Promise<PaginatedResponse<Beneficiary>> {
    return api.get<PaginatedResponse<Beneficiary>>(
      `/api/v1/beneficiaries/${buildQueryString(params)}`
    );
  },

  async getBeneficiary(id: string): Promise<BeneficiaryDetail> {
    return api.get<BeneficiaryDetail>(`/api/v1/beneficiaries/${id}/`);
  },

  async registerBeneficiary(
    data: RegisterBeneficiaryPayload
  ): Promise<ApiSchema<"RegisterBeneficiaryResponse">> {
    return api.post<ApiSchema<"RegisterBeneficiaryResponse">>("/api/v1/beneficiaries/", data);
  },

  async updateBeneficiary(
    id: string,
    data: UpdateBeneficiaryPayload
  ): Promise<ApiSchema<"UpdateBeneficiaryResponse">> {
    return api.patch<ApiSchema<"UpdateBeneficiaryResponse">>(
      `/api/v1/beneficiaries/${id}/`,
      data
    );
  },

  async getDeliveries(params?: ListDeliveriesParams): Promise<PaginatedResponse<ServiceDelivery>> {
    return api.get<PaginatedResponse<ServiceDelivery>>(
      `/api/v1/beneficiaries/deliveries/${buildQueryString(params)}`
    );
  },

  async getDelivery(id: string): Promise<ServiceDelivery> {
    return api.get<ServiceDelivery>(`/api/v1/beneficiaries/deliveries/${id}/`);
  },

  async recordDelivery(
    data: RecordDeliveryPayload
  ): Promise<ApiSchema<"RecordServiceDeliveryResponse">> {
    return api.post<ApiSchema<"RecordServiceDeliveryResponse">>(
      "/api/v1/beneficiaries/deliveries/",
      data
    );
  },
};
