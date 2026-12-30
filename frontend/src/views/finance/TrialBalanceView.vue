<script setup lang="ts">
import { ref } from "vue";
import { RotateCcw } from "@lucide/vue";
import { useFinance } from "@/composables/useFinance";
import type { FiscalPeriod, TrialBalanceQuery } from "@/types/finance";
import PageShell from "@/components/common/PageShell.vue";
import TrialBalanceReport from "@/components/finance/TrialBalanceReport.vue";

const {
  trialBalance,
  fiscalPeriods,
  isLoading,
  errorMessage,
  successMessage,
  loadTrialBalance,
  clearMessages,
} = useFinance("trial_balance");

const selectedPeriodKey = ref("");
const selectedCurrency = ref("");

function encodePeriodKey(p: FiscalPeriod): string {
  return `${p.fiscal_year}::${p.fiscal_period}`;
}

function buildQuery(): TrialBalanceQuery {
  const query: TrialBalanceQuery = {};
  if (selectedCurrency.value) {
    query.currency = selectedCurrency.value;
  }
  if (selectedPeriodKey.value) {
    const [fiscal_year, periodStr] = selectedPeriodKey.value.split("::");
    const fiscal_period = Number(periodStr);
    if (fiscal_year && Number.isInteger(fiscal_period)) {
      query.fiscal_year = fiscal_year;
      query.fiscal_period = fiscal_period;
    }
  }
  return query;
}

async function applyFilters() {
  await loadTrialBalance(buildQuery());
}

async function resetFilters() {
  selectedPeriodKey.value = "";
  selectedCurrency.value = "";
  await loadTrialBalance({});
}
</script>

<template>
  <PageShell
    title="Trial Balance"
    subtitle="Posted debits and credits across all active accounts."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!trialBalance"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <template #title-badges>
      <div
        v-if="trialBalance"
        class="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold"
        :class="
          trialBalance.is_balanced
            ? 'bg-success-50 text-success-800 border-success-200'
            : 'bg-error-50 text-error-800 border-error-200'
        "
      >
        <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
        <span>{{ trialBalance.is_balanced ? "Balanced" : "Unbalanced" }}</span>
      </div>
    </template>

    <div class="toolbar mb-4">
      <div class="search-filters max-w-2xl">
        <select
          v-model="selectedPeriodKey"
          class="filter-select flex-2"
          aria-label="Filter trial balance by fiscal period"
          @change="applyFilters"
        >
          <option value="">All Periods (Cumulative)</option>
          <option v-for="p in fiscalPeriods" :key="encodePeriodKey(p)" :value="encodePeriodKey(p)">
            Period {{ p.fiscal_period }} · {{ p.fiscal_year }} ({{ p.start_date }} – {{ p.end_date }}){{
              p.is_closed ? " [Closed]" : ""
            }}
          </option>
        </select>

        <select
          v-model="selectedCurrency"
          class="filter-select flex-1"
          aria-label="Filter trial balance by currency"
          @change="applyFilters"
        >
          <option value="">Base Currency</option>
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
          <option value="ETB">ETB</option>
        </select>

        <button
          v-if="selectedPeriodKey || selectedCurrency"
          type="button"
          class="btn btn-secondary btn-sm inline-flex items-center gap-1"
          :disabled="isLoading"
          @click="resetFilters"
        >
          <RotateCcw :size="13" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </div>

    <TrialBalanceReport :trial-balance="trialBalance" :is-loading="isLoading" />
  </PageShell>
</template>
