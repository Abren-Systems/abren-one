import type { ApiSchema } from "./api";

export type User = ApiSchema<"UserResponse">;

export type LoginCredentials = ApiSchema<"LoginRequestRequest">;

export type CsrfResponse = ApiSchema<"CsrfTokenResponse">;
