import { api, buildQueryString } from "../client";
import type {
  Account,
  CreateAccountPayload,
  CreateJournalEntryPayload,
  JournalEntry,
  TrialBalance,
} from "@/types/finance";

export interface ListAccountsParams {
  account_type?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

export interface ListJournalEntriesParams {
  status?: string;
  limit?: number;
  offset?: number;
}

export const financeApi = {
  async getAccounts(params?: ListAccountsParams): Promise<Account[]> {
    return api.get<Account[]>(`/api/v1/finance/accounts/${buildQueryString(params)}`);
  },

  async createAccount(data: CreateAccountPayload): Promise<{ account_id: string }> {
    return api.post<{ account_id: string }>("/api/v1/finance/accounts/", data);
  },

  async getJournalEntries(params?: ListJournalEntriesParams): Promise<JournalEntry[]> {
    return api.get<JournalEntry[]>(`/api/v1/finance/journal-entries/${buildQueryString(params)}`);
  },

  async createJournalEntry(data: CreateJournalEntryPayload): Promise<{ entry_id: string }> {
    return api.post<{ entry_id: string }>("/api/v1/finance/journal-entries/", data);
  },

  async postJournalEntry(id: string): Promise<void> {
    return api.post<void>(`/api/v1/finance/journal-entries/${id}/post/`, {});
  },

  async reverseJournalEntry(id: string, reason: string): Promise<{ reversal_entry_id: string }> {
    return api.post<{ reversal_entry_id: string }>(`/api/v1/finance/journal-entries/${id}/reverse/`, { reason });
  },

  async getTrialBalance(currency?: string): Promise<TrialBalance> {
    const qs = buildQueryString(currency ? { currency } : undefined);
    return api.get<TrialBalance>(`/api/v1/finance/trial-balance/${qs}`);
  },
};
