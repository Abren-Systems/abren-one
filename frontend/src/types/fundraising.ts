import type { ApiSchema, WithNumericFields } from "./api";

export type Donor = ApiSchema<"DonorResponse">;

export type Grant = ApiSchema<"GrantResponse"> & {
  donor_name?: string;
};

export type Donation = ApiSchema<"DonationResponse"> & {
  reference?: string;
};

export type CreateDonorPayload = ApiSchema<"CreateDonorRequestRequest">;

export type CreateGrantPayload = WithNumericFields<
  ApiSchema<"CreateGrantRequestRequest">,
  "total_amount"
>;

export type RecordDonationPayload = WithNumericFields<
  ApiSchema<"RecordDonationRequestRequest">,
  "amount"
>;
