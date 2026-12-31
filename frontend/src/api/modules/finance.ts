import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  CloseFiscalPeriodResponse,
  CreateGLAccountPayload,
  CreateJournalEntryPayload,
  FiscalPeriod,
  FiscalPeriodActionPayload,
  GLAccount,
  GLAccountDetail,
  JournalEntry,
  JournalEntryDetail,
  LedgerIntegrityReport,
  ReopenFiscalPeriodResponse,
  ReverseJournalEntryPayload,
  TrialBalance,
  TrialBalanceQuery,
} from "@/types/finance";

export type ListGLAccountsParams = ApiQuery<"v1_finance_gl_accounts_list">;

export type ListJournalEntriesParams = ApiQuery<"v1_finance_journal_entries_list">;

export const financeApi = {
  async getGLAccounts(params?: ListGLAccountsParams): Promise<PaginatedResponse<GLAccount>> {
    return api.get<PaginatedResponse<GLAccount>>(
      `/api/v1/finance/gl-accounts/${buildQueryString(params)}`
    );
  },

  async getGLAccount(id: string): Promise<GLAccountDetail> {
    return api.get<GLAccountDetail>(`/api/v1/finance/gl-accounts/${id}/`);
  },

  async createGLAccount(data: CreateGLAccountPayload): Promise<ApiSchema<"CreateGLAccountResponse">> {
    return api.post<ApiSchema<"CreateGLAccountResponse">>("/api/v1/finance/gl-accounts/", data);
  },

  async getJournalEntries(
    params?: ListJournalEntriesParams
  ): Promise<PaginatedResponse<JournalEntry>> {
    return api.get<PaginatedResponse<JournalEntry>>(
      `/api/v1/finance/journal-entries/${buildQueryString(params)}`
    );
  },

  async getJournalEntry(id: string): Promise<JournalEntryDetail> {
    return api.get<JournalEntryDetail>(`/api/v1/finance/journal-entries/${id}/`);
  },

  async createJournalEntry(
    data: CreateJournalEntryPayload
  ): Promise<ApiSchema<"CreateJournalEntryResponse">> {
    return api.post<ApiSchema<"CreateJournalEntryResponse">>(
      "/api/v1/finance/journal-entries/",
      data
    );
  },

  async postJournalEntry(id: string): Promise<void> {
    return api.post<void>(`/api/v1/finance/journal-entries/${id}/post/`, {});
  },

  async reverseJournalEntry(
    id: string,
    reason: string
  ): Promise<ApiSchema<"ReverseJournalEntryResponse">> {
    const body: ReverseJournalEntryPayload = { reason };
    return api.post<ApiSchema<"ReverseJournalEntryResponse">>(
      `/api/v1/finance/journal-entries/${id}/reverse/`,
      body
    );
  },

  async getTrialBalance(params?: TrialBalanceQuery | string): Promise<TrialBalance> {
    const query: TrialBalanceQuery | undefined =
      typeof params === "string" ? (params ? { currency: params } : undefined) : params;
    const qs = buildQueryString(query);
    return api.get<TrialBalance>(`/api/v1/finance/trial-balance/${qs}`);
  },

  async getLedgerIntegrity(): Promise<LedgerIntegrityReport> {
    return api.get<LedgerIntegrityReport>("/api/v1/finance/ledger-integrity/");
  },

  async getFiscalPeriods(): Promise<FiscalPeriod[]> {
    return api.get<FiscalPeriod[]>("/api/v1/finance/fiscal-periods/");
  },

  async closeFiscalPeriod(
    data: FiscalPeriodActionPayload
  ): Promise<CloseFiscalPeriodResponse> {
    return api.post<CloseFiscalPeriodResponse>("/api/v1/finance/fiscal-periods/close/", data);
  },

  async reopenFiscalPeriod(
    data: FiscalPeriodActionPayload
  ): Promise<ReopenFiscalPeriodResponse> {
    return api.post<ReopenFiscalPeriodResponse>("/api/v1/finance/fiscal-periods/reopen/", data);
  },
};
