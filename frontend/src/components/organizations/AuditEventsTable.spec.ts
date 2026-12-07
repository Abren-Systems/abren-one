import { describe, it, expect, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import AuditEventsTable from "./AuditEventsTable.vue";
import type { AuditEvent } from "@/types/audit";

const mockEvents: AuditEvent[] = [
  {
    id: "evt-1",
    actor_type: "user",
    actor_id: "user-1",
    actor_username: "yuma",
    actor_role: "owner",
    organization_id: "org-1",
    action: "program.created",
    target_type: "programs.Program",
    target_id: "prog-1",
    timestamp: "2026-12-07T20:00:00Z",
    correlation_id: "corr-1",
    outcome: "success",
    metadata: { name: "Emergency Relief" },
  },
  {
    id: "evt-2",
    actor_type: "user",
    actor_id: "user-2",
    actor_username: "staff_user",
    actor_role: "staff",
    organization_id: "org-1",
    action: "finance.account.denied",
    target_type: "finance.Account",
    target_id: "acc-1",
    timestamp: "2026-12-07T20:05:00Z",
    correlation_id: "corr-2",
    outcome: "denied",
    metadata: {},
  },
];

describe("AuditEventsTable.vue", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders audit events and emits inspect-event", async () => {
    const wrapper = mount(AuditEventsTable, {
      props: { events: mockEvents, page: 1, pageSize: 25, totalItems: 2 },
    });

    const rows = wrapper.findAll("tbody tr");
    expect(rows).toHaveLength(2);
    expect(wrapper.text()).toContain("program.created");
    expect(wrapper.text()).toContain("yuma");
    expect(wrapper.text()).toContain("Denied");

    await rows[0].find("button").trigger("click");
    expect(wrapper.emitted("inspect-event")?.[0]).toEqual([mockEvents[0]]);
  });

  it("emits filtersChange for debounced search and immediate outcome filter", async () => {
    vi.useFakeTimers();
    const wrapper = mount(AuditEventsTable, {
      props: { events: mockEvents },
    });

    await wrapper.find('select[aria-label="Filter by outcome"]').setValue("denied");
    expect(wrapper.emitted("filtersChange")!.at(-1)![0]).toMatchObject({ outcome: "denied" });

    await wrapper.find('input[type="search"]').setValue("program");
    vi.advanceTimersByTime(300);
    expect(wrapper.emitted("filtersChange")!.at(-1)![0]).toMatchObject({
      outcome: "denied",
      search: "program",
    });
  });

  it("emits update:page from PaginationBar", async () => {
    const wrapper = mount(AuditEventsTable, {
      props: { events: mockEvents, page: 1, pageSize: 1, totalItems: 5 },
    });

    await wrapper.find('button[aria-label="Next page"]').trigger("click");
    expect(wrapper.emitted("update:page")).toEqual([[2]]);
  });
});
