import { api, buildQueryString } from "../client";
import type { ApiQuery, ApiSchema, PaginatedResponse } from "@/types/api";
import type {
  Account,
  AccountDetail,
  CreateAccountPayload,
  CreateJournalEntryPayload,
  JournalEntry,
  JournalEntryDetail,
  ReverseJournalEntryPayload,
  TrialBalance,
} from "@/types/finance";

export type ListAccountsParams = ApiQuery<"v1_finance_accounts_list">;

export type ListJournalEntriesParams = ApiQuery<"v1_finance_journal_entries_list">;

export const financeApi = {
  async getAccounts(params?: ListAccountsParams): Promise<PaginatedResponse<Account>> {
    return api.get<PaginatedResponse<Account>>(
      `/api/v1/finance/accounts/${buildQueryString(params)}`
    );
  },

  async getAccount(id: string): Promise<AccountDetail> {
    return api.get<AccountDetail>(`/api/v1/finance/accounts/${id}/`);
  },

  async createAccount(data: CreateAccountPayload): Promise<ApiSchema<"CreateAccountResponse">> {
    return api.post<ApiSchema<"CreateAccountResponse">>("/api/v1/finance/accounts/", data);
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

  async getTrialBalance(currency?: string): Promise<TrialBalance> {
    const query: ApiQuery<"v1_finance_trial_balance_retrieve"> | undefined = currency
      ? { currency }
      : undefined;
    const qs = buildQueryString(query);
    return api.get<TrialBalance>(`/api/v1/finance/trial-balance/${qs}`);
  },
};
