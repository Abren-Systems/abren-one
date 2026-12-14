import type { ApiSchema, WithNumericFields } from "./api";

export type BeneficiarySummary = ApiSchema<"BeneficiarySummaryResponse">;

export type BeneficiaryDetail = ApiSchema<"BeneficiaryDetailResponse">;

export type Beneficiary = BeneficiarySummary & Partial<BeneficiaryDetail>;

export type ServiceDelivery = ApiSchema<"ServiceDeliveryResponse">;

export type RegisterBeneficiaryPayload = ApiSchema<"RegisterBeneficiaryRequestRequest">;

export type UpdateBeneficiaryPayload = ApiSchema<"PatchedUpdateBeneficiaryRequestRequest">;

export type RecordDeliveryPayload = WithNumericFields<
  ApiSchema<"RecordServiceDeliveryRequestRequest">,
  "quantity"
>;
