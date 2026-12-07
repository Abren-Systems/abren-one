<script setup lang="ts">
import { CheckCircle2, AlertTriangle } from "lucide-vue-next";
import type { TrialBalance } from "@/types/finance";
import EmptyState from "@/components/common/EmptyState.vue";

defineProps<{
  trialBalance: TrialBalance | null;
  isLoading?: boolean;
}>();

const accountTypeClasses: Record<string, string> = {
  asset: "bg-primary-50 text-primary-700 border-primary-200",
  liability: "bg-warning-50 text-warning-800 border-warning-200",
  equity: "bg-secondary-50 text-secondary-700 border-secondary-200",
  revenue: "bg-success-50 text-success-800 border-success-200",
  expense: "bg-error-50 text-error-800 border-error-200",
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <div v-if="!trialBalance || trialBalance.items.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Trial Balance Data"
        message="No posted journal entries have been recorded yet. The trial balance is calculated from authoritative posted ledger transactions."
      />
    </div>

    <div v-else class="card table-card flex flex-col">
      <div class="flex justify-between items-center px-6 py-5 border-b border-default flex-wrap gap-4">
        <div>
          <h3 class="m-0 text-lg font-bold text-highlighted">Authoritative Trial Balance</h3>
          <p class="mt-1 mb-0 text-[0.8125rem] text-muted">
            Cumulative posted debits and credits across all active accounts.
          </p>
        </div>
        <div
          class="tb-status-badge inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold tracking-wider"
          :class="
            trialBalance.is_balanced
              ? 'balanced bg-success-50 text-success-800 border-success-200'
              : 'unbalanced bg-error-50 text-error-800 border-error-200'
          "
        >
          <CheckCircle2 v-if="trialBalance.is_balanced" :size="14" aria-hidden="true" />
          <AlertTriangle v-else :size="14" aria-hidden="true" />
          <span>{{ trialBalance.is_balanced ? "LEDGER BALANCED" : "UNBALANCED" }}</span>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Account Code</th>
              <th>Account Name</th>
              <th>Type</th>
              <th class="num-col">Debit Balance ({{ trialBalance.currency }})</th>
              <th class="num-col">Credit Balance ({{ trialBalance.currency }})</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in trialBalance.items" :key="item.account_id">
              <td class="code-cell text-primary">{{ item.code }}</td>
              <td><strong>{{ item.name }}</strong></td>
              <td>
                <span
                  class="inline-block px-2 py-0.5 rounded-xs border text-[0.7rem] font-bold tracking-wide"
                  :class="accountTypeClasses[item.account_type] || 'bg-elevated text-toned border-default'"
                >
                  {{ item.account_type.toUpperCase() }}
                </span>
              </td>
              <td class="num-col font-mono">
                {{ Number(item.balance_debit) > 0 ? item.balance_debit : "—" }}
              </td>
              <td class="num-col font-mono">
                {{ Number(item.balance_credit) > 0 ? item.balance_credit : "—" }}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="bg-muted border-t-2 border-accented text-highlighted font-bold">
              <td colspan="3"><strong>TOTALS</strong></td>
              <td class="num-col font-mono font-bold">
                {{ trialBalance.total_debits }} {{ trialBalance.currency }}
              </td>
              <td class="num-col font-mono font-bold">
                {{ trialBalance.total_credits }} {{ trialBalance.currency }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  </div>
</template>
