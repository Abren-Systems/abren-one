import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import JournalEntryDetailView from "./JournalEntryDetailView.vue";
import ReverseJournalEntryModal from "@/components/finance/modals/ReverseJournalEntryModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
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

  function setOwnerTenant() {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "admin",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");
  }

  function makeJournalEntry(status: string) {
    return {
      id: "je-1",
      organization_id: "org-1",
      entry_number: "JE-2026-0001",
      entry_date: "2026-04-01",
      fiscal_year: "2025/26",
      fiscal_period: 10,
      memo: "Opening Grant Allocation",
      currency: "USD",
      status,
      posted_at: status === "posted" ? "2026-04-01T10:00:00Z" : null,
      posted_by: status === "posted" ? "user-1" : null,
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
    };
  }

  async function mountJournalDetail() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/finance/journal", component: { template: "<div />" } },
        { path: "/finance/journal/:id", component: JournalEntryDetailView },
      ],
    });
    await router.push("/finance/journal/je-1");
    await router.isReady();
    const wrapper = mount(JournalEntryDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();
    return wrapper;
  }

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
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");

    const getSpy = vi.spyOn(financeApi, "getJournalEntry").mockResolvedValue({
      id: "je-1",
      organization_id: "org-1",
      entry_number: "JE-2026-0001",
      entry_date: "2026-04-01",
      fiscal_year: "2025/26",
      fiscal_period: 10,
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

  it("surfaces posting errors for an unbalanced draft entry", async () => {
    setOwnerTenant();
    vi.spyOn(financeApi, "getJournalEntry").mockResolvedValue(makeJournalEntry("draft"));
    vi.spyOn(financeApi, "postJournalEntry").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Posting failed.",
        details: [{ field: "status", message: "Entry is not balanced.", code: "invalid" }],
      })
    );
    const wrapper = await mountJournalDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Post to Ledger")!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Posting failed.");
  });

  it("reverses a posted entry and confirms the generated reversal number", async () => {
    setOwnerTenant();
    vi.spyOn(financeApi, "getJournalEntry").mockResolvedValue(makeJournalEntry("posted"));
    const reverseSpy = vi.spyOn(financeApi, "reverseJournalEntry").mockResolvedValue({
      original_entry_id: "je-1",
      original_entry_number: "JE-2026-0001",
      reversal_entry_id: "je-2",
      reversal_entry_number: "JE-2026-0002",
      reversed_at: "2026-04-02T10:00:00Z",
    });
    const toastStore = useToastStore();
    const wrapper = await mountJournalDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Reverse Entry")!.trigger("click");
    const modal = wrapper.getComponent(ReverseJournalEntryModal);
    await modal.find("#rev-reason").setValue("Duplicate journal entry");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(reverseSpy).toHaveBeenCalledWith("je-1", "Duplicate journal entry");
    expect(modal.props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Entry reversed (JE-2026-0002).")).toBe(true);
  });

  it("keeps the reversal dialog open and shows field errors when reversal fails", async () => {
    setOwnerTenant();
    vi.spyOn(financeApi, "getJournalEntry").mockResolvedValue(makeJournalEntry("posted"));
    vi.spyOn(financeApi, "reverseJournalEntry").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Reversal failed.",
        details: [{ field: "reason", message: "Provide a specific reversal reason.", code: "invalid" }],
      })
    );
    const wrapper = await mountJournalDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Reverse Entry")!.trigger("click");
    const modal = wrapper.getComponent(ReverseJournalEntryModal);
    await modal.find("#rev-reason").setValue("wrong");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Reversal failed.");
    expect(wrapper.text()).toContain("Provide a specific reversal reason.");
    expect(modal.props("open")).toBe(true);
  });
});
