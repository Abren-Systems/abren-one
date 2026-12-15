import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import JournalEntriesView from "./JournalEntriesView.vue";
import { useTenantStore } from "@/stores/tenant";
import { financeApi } from "@/api/modules/finance";

describe("JournalEntriesView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("loads and renders posted journal entries", async () => {
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
    }];
    tenant.selectOrganization("org-1");

    vi.spyOn(financeApi, "getAccounts").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [{
        id: "acc-1",
        organization_id: "org-1",
        code: "1010",
        name: "Cash",
        account_type: "asset",
        currency: "USD",
        is_active: true,
      }],
    });
    vi.spyOn(financeApi, "getJournalEntries").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [{
        id: "je-1",
        entry_number: "JE-2026-001",
        entry_date: "2026-06-01",
        memo: "Donor funding",
        currency: "USD",
        status: "posted",
        total_amount: "500.00",
        reversal_of_id: null,
      }],
    });
    vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue({
      items: [],
      total_debits: "0.00",
      total_credits: "0.00",
      is_balanced: true,
      currency: "USD",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/finance/journal", component: JournalEntriesView }],
    });
    await router.push("/finance/journal");
    await router.isReady();

    const wrapper = mount(JournalEntriesView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("JE-2026-001");
    expect(wrapper.text()).toContain("Donor funding");
  });
});
