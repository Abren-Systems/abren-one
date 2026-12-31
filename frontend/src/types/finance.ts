import type { ApiQuery, ApiSchema, WithNumericFields } from "./api";

export type GLAccountSummary = ApiSchema<"GLAccountSummaryResponse">;

export type GLAccountDetail = ApiSchema<"GLAccountDetailResponse">;

export type GLAccount = GLAccountSummary & Partial<GLAccountDetail>;

export type JournalLine = Partial<Pick<ApiSchema<"JournalLineDetail">, "id" | "account_code" | "account_name">> &
  WithNumericFields<Pick<ApiSchema<"JournalLineDetail">, "account_id" | "debit" | "credit">, "debit" | "credit"> & {
    memo?: string;
  };

export type JournalEntrySummary = ApiSchema<"JournalEntrySummaryResponse">;

export type JournalEntryDetail = ApiSchema<"JournalEntryDetailResponse">;

export type JournalEntry = JournalEntrySummary & Partial<JournalEntryDetail>;

export type TrialBalanceItem = ApiSchema<"TrialBalanceItem">;

export type TrialBalance = ApiSchema<"TrialBalanceResponse">;

export type TrialBalanceQuery = ApiQuery<"v1_finance_trial_balance_retrieve">;

export type LedgerViolation = ApiSchema<"LedgerViolation">;

export type LedgerIntegrityReport = ApiSchema<"LedgerIntegrityResponse">;

export type FiscalPeriod = ApiSchema<"FiscalPeriodSummaryResponse">;

export type FiscalPeriodActionPayload = ApiSchema<"CloseFiscalPeriodRequestRequest">;

export type CloseFiscalPeriodResponse = ApiSchema<"CloseFiscalPeriodResponse">;

export type ReopenFiscalPeriodResponse = ApiSchema<"ReopenFiscalPeriodResponse">;

export type CreateGLAccountPayload = ApiSchema<"CreateGLAccountRequestRequest">;

export type CreateJournalLinePayload = WithNumericFields<
  ApiSchema<"JournalLineInputRequest">,
  "debit" | "credit"
>;

export type CreateJournalEntryPayload = Omit<
  ApiSchema<"CreateJournalEntryRequestRequest">,
  "lines"
> & {
  lines: CreateJournalLinePayload[];
};

export type ReverseJournalEntryPayload = ApiSchema<"ReverseJournalEntryRequestRequest">;
