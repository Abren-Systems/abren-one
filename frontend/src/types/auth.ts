import type { ApiSchema } from "./api";

export type User = ApiSchema<"UserResponse">;

export type LoginCredentials = ApiSchema<"LoginRequestRequest">;

export type UpdateProfilePayload = ApiSchema<"PatchedUpdateProfileRequestRequest">;

export type ChangePasswordPayload = ApiSchema<"ChangePasswordRequestRequest">;

export type ChangePasswordResponse = ApiSchema<"ChangePasswordResponse">;

export type CsrfResponse = ApiSchema<"CsrfTokenResponse">;
