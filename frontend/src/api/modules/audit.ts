import { api, buildQueryString } from "../client";
import type { ApiQuery, PaginatedResponse } from "@/types/api";
import type { AuditEvent } from "@/types/audit";

export type ListAuditEventsParams = ApiQuery<"v1_audit_events_list">;

export const auditApi = {
  async getEvents(params?: ListAuditEventsParams): Promise<PaginatedResponse<AuditEvent>> {
    return api.get<PaginatedResponse<AuditEvent>>(
      `/api/v1/audit/events/${buildQueryString(params)}`
    );
  },
};
