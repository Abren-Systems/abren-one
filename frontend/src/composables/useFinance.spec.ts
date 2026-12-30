import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useFinance } from "./useFinance";
import { ApiError } from "@/api/client";
import { financeApi } from "@/api/modules/finance";
import { useTenantStore } from "@/stores/tenant";
import type { PaginatedResponse } from "@/types/api";
import type { TrialBalance } from "@/types/finance";

const pageOf = <T>(results: T[], count = results.length): PaginatedResponse<T> => ({
  count,
  limit: 25,
  offset: 0,
  results,
});

const mockEmptyTB: TrialBalance = {
  currency: "USD",
  items: [],
  total_debits: "0.00",
  total_credits: "0.00",
  is_balanced: true,
};

describe("useFinance composable", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const tenant = useTenantStore();
    tenant.selectOrganization("org-finance-test-1");
    vi.restoreAllMocks();
  });

  it("loads accounts, journal entries, and trial balance successfully", async () => {
    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue(pageOf([
      {
        id: "acc-1",
        code: "1010",
        name: "Cash and Cash Equivalents",
        account_type: "asset",
        currency: "USD",
        is_active: true,
      },
    ]));
    vi.spyOn(financeApi, "getJournalEntries").mockResolvedValue(pageOf([
      {
        id: "entry-1",
        entry_number: "JE-2026-0001",
        entry_date: "2026-01-01",
        fiscal_year: "2025/26",
        fiscal_period: 6,
        memo: "Initial Capital Contribution",
        currency: "USD",
        status: "draft",
        total_amount: "1000.00",
        reversal_of_id: null,
      },
    ]));
    vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue(mockEmptyTB);
    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue([]);

    const finance = useFinance();
    await finance.loadData();

    expect(finance.glAccounts.value.length).toBe(1);
    expect(finance.glAccounts.value[0].code).toBe("1010");
    expect(finance.journalEntries.value.length).toBe(1);
    expect(finance.journalEntries.value[0].entry_number).toBe("JE-2026-0001");
    expect(finance.trialBalance.value?.is_balanced).toBe(true);
    expect(finance.isLoading.value).toBe(false);
    expect(finance.errorMessage.value).toBeNull();
  });

  it("creates account and refreshes state", async () => {
    const createSpy = vi.spyOn(financeApi, "createGLAccount").mockResolvedValue({
      account_id: "acc-new",
      code: "1200",
      name: "Accounts Receivable",
      account_type: "asset",
      currency: "USD",
    });
    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getJournalEntries").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue(mockEmptyTB);
    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue([]);

    const finance = useFinance();
    await finance.createGLAccount({
      code: "1200",
      name: "Accounts Receivable",
      account_type: "asset",
      currency: "USD",
    });

    expect(createSpy).toHaveBeenCalledWith({
      code: "1200",
      name: "Accounts Receivable",
      account_type: "asset",
      currency: "USD",
    });
    expect(finance.successMessage.value).toBe("Account 1200 created successfully.");
  });

  it("creates journal entry and refreshes state", async () => {
    const createSpy = vi.spyOn(financeApi, "createJournalEntry").mockResolvedValue({
      journal_entry_id: "entry-new",
      entry_id: "entry-new",
      entry_number: "JE-2026-0002",
      status: "draft",
      total_debits: "100.00",
      total_credits: "100.00",
    });
    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getJournalEntries").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue(mockEmptyTB);
    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue([]);

    const finance = useFinance();
    await finance.createJournalEntry({
      entry_date: "2026-01-02",
      memo: "Office Supplies",
      lines: [
        { account_id: "acc-1", debit: 100, credit: 0, memo: "Supplies" },
        { account_id: "acc-2", debit: 0, credit: 100, memo: "Cash paid" },
      ],
    });

    expect(createSpy).toHaveBeenCalled();
    expect(finance.successMessage.value).toBe("Journal entry recorded successfully.");
  });

  it("posts journal entry to general ledger", async () => {
    const postSpy = vi.spyOn(financeApi, "postJournalEntry").mockResolvedValue(undefined);
    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getJournalEntries").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue(mockEmptyTB);
    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue([]);

    const finance = useFinance();
    await finance.postJournalEntry("entry-123");

    expect(postSpy).toHaveBeenCalledWith("entry-123");
    expect(finance.successMessage.value).toBe("Journal entry posted to general ledger.");
  });

  it("reverses journal entry and sets success message", async () => {
    const reverseSpy = vi.spyOn(financeApi, "reverseJournalEntry").mockResolvedValue({
      original_entry_id: "entry-123",
      original_entry_number: "JE-2026-0001",
      reversal_entry_id: "rev-999",
      reversal_entry_number: "JE-2026-0002",
      reversed_at: "2026-01-03T10:00:00Z",
    });
    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getJournalEntries").mockResolvedValue(pageOf([]));
    vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue(mockEmptyTB);
    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue([]);

    const finance = useFinance();
    await finance.reverseJournalEntry("entry-123", "Duplicate entry error");

    expect(reverseSpy).toHaveBeenCalledWith("entry-123", "Duplicate entry error");
    expect(finance.successMessage.value).toBe("Journal entry reversed with offsetting entry.");
  });

  it("populates fieldErrors on ApiError and clears messages on call", async () => {
    vi.spyOn(financeApi, "createGLAccount").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Account validation failed.",
        details: [{ field: "code", message: "Duplicate account code.", code: "unique" }],
      })
    );

    const finance = useFinance();
    await expect(
      finance.createGLAccount({
        code: "1010",
        name: "Cash",
        account_type: "asset",
        currency: "USD",
      })
    ).rejects.toThrow("Account validation failed.");

    expect(finance.errorMessage.value).toBe("Account validation failed.");
    expect(finance.fieldErrors.value).toEqual({ code: "Duplicate account code." });

    finance.successMessage.value = "Success!";
    finance.clearMessages();

    expect(finance.errorMessage.value).toBeNull();
    expect(finance.successMessage.value).toBeNull();
    expect(finance.fieldErrors.value).toEqual({});
  });

  it("supports server pagination and filters for accounts", async () => {
    const spy = vi
      .spyOn(financeApi, "getGLAccounts")
      .mockResolvedValue({ count: 40, limit: 25, offset: 25, results: [] });

    const { glAccountsPagination } = useFinance("gl_accounts");
    await glAccountsPagination.setPage(2);
    expect(spy).toHaveBeenLastCalledWith({ limit: 25, offset: 25 });
    expect(glAccountsPagination.totalItems).toBe(40);

    await glAccountsPagination.setFilters({ account_type: "asset" });
    expect(spy).toHaveBeenLastCalledWith({ account_type: "asset", limit: 25, offset: 0 });
  });
});
