import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import JournalEntriesView from "./JournalEntriesView.vue";
import JournalEntriesTable from "@/components/finance/JournalEntriesTable.vue";
import CreateJournalEntryModal from "@/components/finance/modals/CreateJournalEntryModal.vue";
import ReverseJournalEntryModal from "@/components/finance/modals/ReverseJournalEntryModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { financeApi } from "@/api/modules/finance";
import type { JournalEntry } from "@/types/finance";

describe("JournalEntriesView.vue", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
  });

  const entries: JournalEntry[] = [
    {
      id: "je-draft",
      entry_number: "JE-2026-001",
      entry_date: "2026-06-01",
      fiscal_year: "2025/26",
      fiscal_period: 12,
      memo: "Donor funding",
      currency: "USD",
      status: "draft",
      total_amount: "500.00",
      reversal_of_id: null,
    },
    {
      id: "je-posted",
      entry_number: "JE-2026-002",
      entry_date: "2026-06-02",
      fiscal_year: "2025/26",
      fiscal_period: 12,
      memo: "Office supplies",
      currency: "USD",
      status: "posted",
      total_amount: "75.00",
      reversal_of_id: null,
    },
  ];

  function setOwnerTenant() {
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
      base_currency: "ETB",
    }];
    tenant.selectOrganization("org-1");
  }

  function mockJournalLists() {
    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue({
      count: 2,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "acc-1",
          organization_id: "org-1",
          code: "1010",
          name: "Cash",
          account_type: "asset",
          currency: "USD",
          is_active: true,
        },
        {
          id: "acc-2",
          organization_id: "org-1",
          code: "4010",
          name: "Grant Revenue",
          account_type: "revenue",
          currency: "USD",
          is_active: true,
        },
      ],
    });
    vi.spyOn(financeApi, "getJournalEntries").mockResolvedValue({
      count: entries.length,
      limit: 25,
      offset: 0,
      results: entries,
    });
  }

  async function mountJournal() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/finance/journal", component: JournalEntriesView }],
    });
    await router.push("/finance/journal");
    await router.isReady();
    const wrapper = mount(JournalEntriesView, { global: { plugins: [pinia, router] } });
    await flushPromises();
    return wrapper;
  }

  it("loads and renders posted journal entries", async () => {
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
      base_currency: "ETB",
    }];
    tenant.selectOrganization("org-1");

    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue({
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
        fiscal_year: "2025/26",
        fiscal_period: 12,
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

    const wrapper = mount(JournalEntriesView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("JE-2026-001");
    expect(wrapper.text()).toContain("Donor funding");
  });

  it("creates and reverses entries through their modals and posts draft entries", async () => {
    setOwnerTenant();
    mockJournalLists();
    const postSpy = vi.spyOn(financeApi, "postJournalEntry").mockResolvedValue(undefined);
    const reverseSpy = vi.spyOn(financeApi, "reverseJournalEntry").mockResolvedValue({
      original_entry_id: "je-posted",
      original_entry_number: "JE-2026-002",
      reversal_entry_id: "je-reversal",
      reversal_entry_number: "JE-2026-003",
      reversed_at: "2026-06-03T10:00:00Z",
    });
    const createSpy = vi.spyOn(financeApi, "createJournalEntry").mockResolvedValue({
      journal_entry_id: "je-created",
      entry_id: "je-created",
      entry_number: "JE-2026-004",
      status: "draft",
      total_debits: "100.00",
      total_credits: "100.00",
    });
    const wrapper = await mountJournal();

    await wrapper.get(".btn-post").trigger("click");
    await flushPromises();
    expect(postSpy).toHaveBeenCalledWith("je-draft");

    await wrapper.get(".btn-reverse").trigger("click");
    await flushPromises();
    expect(wrapper.getComponent(ReverseJournalEntryModal).props("open")).toBe(true);
    wrapper.getComponent(ReverseJournalEntryModal).vm.$emit(
      "confirm",
      "je-posted",
      "Duplicate posting"
    );
    await flushPromises();
    expect(reverseSpy).toHaveBeenCalledWith("je-posted", "Duplicate posting");
    expect(wrapper.getComponent(ReverseJournalEntryModal).props("open")).toBe(false);

    wrapper.getComponent(JournalEntriesTable).vm.$emit("openCreateEntry");
    await flushPromises();
    expect(wrapper.getComponent(CreateJournalEntryModal).props("open")).toBe(true);
    wrapper.getComponent(CreateJournalEntryModal).vm.$emit("create", {
      entry_date: "2026-06-04",
      memo: "Emergency supplies",
      currency: "USD",
      post_immediately: false,
      lines: [
        { account_id: "acc-1", debit: 100, credit: 0, memo: "Supplies" },
        { account_id: "acc-2", debit: 0, credit: 100, memo: "Funding" },
      ],
    });
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({
      entry_date: "2026-06-04",
      memo: "Emergency supplies",
      currency: "USD",
      post_immediately: false,
      lines: [
        { account_id: "acc-1", debit: 100, credit: 0, memo: "Supplies" },
        { account_id: "acc-2", debit: 0, credit: 100, memo: "Funding" },
      ],
    });
    expect(wrapper.getComponent(CreateJournalEntryModal).props("open")).toBe(false);
  });

  it("surfaces API errors when posting or reversing an entry fails", async () => {
    setOwnerTenant();
    mockJournalLists();
    vi.spyOn(financeApi, "postJournalEntry").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Posting failed.",
        details: [{ field: "status", message: "Entry is not balanced.", code: "invalid" }],
      })
    );
    vi.spyOn(financeApi, "reverseJournalEntry").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Reversal failed.",
        details: [{ field: "reason", message: "Reason is required.", code: "invalid" }],
      })
    );
    const wrapper = await mountJournal();

    await wrapper.get(".btn-post").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Posting failed.");

    await wrapper.get(".btn-reverse").trigger("click");
    await flushPromises();
    wrapper.getComponent(ReverseJournalEntryModal).vm.$emit(
      "confirm",
      "je-posted",
      "Incorrect entry"
    );
    await flushPromises();

    expect(wrapper.text()).toContain("Reversal failed.");
    expect(wrapper.text()).toContain("Reason is required.");
    expect(wrapper.getComponent(ReverseJournalEntryModal).props("open")).toBe(true);
  });
});
