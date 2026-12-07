<script setup lang="ts">
import { useFinance } from "@/composables/useFinance";
import PageShell from "@/components/common/PageShell.vue";
import TrialBalanceReport from "@/components/finance/TrialBalanceReport.vue";

const { trialBalance, isLoading, errorMessage, successMessage, clearMessages } =
  useFinance("trial_balance");
</script>

<template>
  <PageShell
    title="Trial Balance"
    subtitle="Authoritative posted debits and credits across all active accounts."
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

    <TrialBalanceReport :trial-balance="trialBalance" :is-loading="isLoading" />
  </PageShell>
</template>
