import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import AuditView from "./AuditView.vue";
import { useTenantStore } from "@/stores/tenant";
import { auditApi } from "@/api/modules/audit";

describe("AuditView.vue", () => {
  beforeAll(() => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    }
  });

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  function setRole(role: "owner" | "staff") {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role,
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");
  }

  async function mountAudit() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/organizations/audit", component: AuditView }],
    });
    await router.push("/organizations/audit");
    await router.isReady();
    return mount(AuditView, { global: { plugins: [router] } });
  }

  it("gates audit events for staff users without org:view_audit", async () => {
    setRole("staff");
    const getEventsSpy = vi.spyOn(auditApi, "getEvents");

    const wrapper = await mountAudit();
    await flushPromises();

    expect(getEventsSpy).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Restricted Access");
  });

  it("loads audit events for owners and inspects event metadata on click", async () => {
    setRole("owner");
    vi.spyOn(auditApi, "getEvents").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "evt-1",
          organization_id: "org-1",
          action: "finance.journal_entry.posted",
          outcome: "success",
          actor_type: "user",
          actor_id: "u-1",
          actor_username: "admin",
          actor_role: "owner",
          target_type: "journal_entry",
          target_id: "je-1",
          correlation_id: "corr-1",
          timestamp: "2026-06-01T10:00:00Z",
          metadata: { entry_number: "JE-001" },
        },
      ],
    });

    const wrapper = await mountAudit();
    await flushPromises();

    expect(wrapper.text()).toContain("finance.journal_entry.posted");
    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Audit Event Details");
    expect(wrapper.text()).toContain("JE-001");
  });
});
