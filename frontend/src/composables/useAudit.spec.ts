import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useAudit } from "./useAudit";
import { auditApi } from "@/api/modules/audit";
import { useTenantStore } from "@/stores/tenant";
import type { AuditEvent } from "@/types/audit";

const mockEvents: AuditEvent[] = [
  {
    id: "evt-1",
    actor_type: "user",
    actor_id: "user-1",
    actor_username: "admin",
    actor_role: "owner",
    organization_id: "org-1",
    action: "program.created",
    target_type: "programs.Program",
    target_id: "prog-1",
    timestamp: "2026-12-07T20:00:00Z",
    correlation_id: "corr-1",
    outcome: "success",
    metadata: { name: "Emergency Nutrition" },
  },
];

describe("useAudit composable", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  function setRole(role: "owner" | "admin" | "staff" | "member") {
    const tenant = useTenantStore();
    tenant.organizations = [
      {
        organization_id: "org-1",
        name: "Org",
        slug: "org",
        role,
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenant.selectOrganization("org-1");
  }

  it("loads paginated audit events for admins and owners", async () => {
    setRole("admin");
    const spy = vi.spyOn(auditApi, "getEvents").mockResolvedValue({
      count: 30,
      limit: 25,
      offset: 0,
      results: mockEvents,
    });

    const { events, eventsPagination, loadData } = useAudit();
    await loadData();

    expect(spy).toHaveBeenCalledWith({ limit: 25, offset: 0 });
    expect(events.value).toHaveLength(1);
    expect(eventsPagination.totalItems).toBe(30);

    await eventsPagination.setFilters({ outcome: "denied" });
    expect(spy).toHaveBeenLastCalledWith({ outcome: "denied", limit: 25, offset: 0 });
  });

  it("does not query audit endpoint when role lacks org:view_audit", async () => {
    setRole("staff");
    const spy = vi.spyOn(auditApi, "getEvents").mockResolvedValue({
      count: 0,
      limit: 25,
      offset: 0,
      results: [],
    });

    const { events, eventsLoaded, loadData } = useAudit();
    await loadData();

    expect(spy).not.toHaveBeenCalled();
    expect(events.value).toEqual([]);
    expect(eventsLoaded.value).toBe(true);
  });
});
