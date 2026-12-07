import type { ApiSchema } from "./api";

export type ProgramSummary = ApiSchema<"ProgramSummaryResponse">;

export type ProgramDetail = ApiSchema<"ProgramDetailResponse">;

export type Program = ProgramSummary & Partial<ProgramDetail>;

export type ProjectSummary = ApiSchema<"ProjectSummaryResponse">;

export type ProjectDetail = ApiSchema<"ProjectDetailResponse">;

export type Project = ProjectSummary & Partial<ProjectDetail>;

export type Activity = ApiSchema<"ActivitySummaryResponse">;

export type ActivityDetail = ApiSchema<"ActivityDetailResponse">;

export type CreateProgramPayload = ApiSchema<"CreateProgramRequestRequest">;

export type CreateProjectPayload = ApiSchema<"CreateProjectRequestRequest">;

export type CreateActivityPayload = ApiSchema<"CreateActivityRequestRequest">;
