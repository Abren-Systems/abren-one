import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import JournalEntryDetailView from "./JournalEntryDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { financeApi } from "@/api/modules/finance";

describe("JournalEntryDetailView", () => {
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

  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
  });

  it("loads journal entry details, lines, and triggers posting for draft entries", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "admin",
        status: "active",
        is_active: true,
      },
    ];
    tenantStore.selectOrganization("org-1");

    const getSpy = vi.spyOn(financeApi, "getJournalEntry").mockResolvedValue({
      id: "je-1",
      organization_id: "org-1",
      entry_number: "JE-2026-0001",
      entry_date: "2026-04-01",
      memo: "Opening Grant Allocation",
      currency: "USD",
      status: "draft",
      posted_at: null,
      posted_by: null,
      source_document: "DOC-01",
      reversal_of_id: null,
      program_id: null,
      grant_id: null,
      donation_id: null,
      total_debits: "500.00",
      total_credits: "500.00",
      lines: [
        {
          id: "l-1",
          account_id: "acc-1",
          account_code: "1010",
          account_name: "Operating Cash",
          debit: "500.00",
          credit: "0.00",
          memo: "Cash in",
        },
        {
          id: "l-2",
          account_id: "acc-2",
          account_code: "4010",
          account_name: "Grant Income",
          debit: "0.00",
          credit: "500.00",
          memo: "Grant income",
        },
      ],
    });
    const postSpy = vi.spyOn(financeApi, "postJournalEntry").mockResolvedValue();

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/finance/journal", component: { template: "<div />" } },
        { path: "/finance/journal/:id", component: JournalEntryDetailView },
      ],
    });
    await router.push("/finance/journal/je-1");
    await router.isReady();

    const wrapper = mount(JournalEntryDetailView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    expect(getSpy).toHaveBeenCalledWith("je-1");
    expect(wrapper.text()).toContain("Journal JE-2026-0001");
    expect(wrapper.text()).toContain("Operating Cash");
    expect(wrapper.text()).toContain("Grant Income");

    const postBtn = wrapper.findAll("button").find((b) => b.text().includes("Post to Ledger"));
    expect(postBtn).toBeDefined();
    await postBtn!.trigger("click");
    await flushPromises();

    expect(postSpy).toHaveBeenCalledWith("je-1");
  });
});
