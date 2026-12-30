<script setup lang="ts">
import { computed, ref } from "vue";
import { Lock, LockOpen } from "@lucide/vue";
import { useFinance } from "@/composables/useFinance";
import { usePermissions } from "@/composables/usePermissions";
import type { FiscalPeriod } from "@/types/finance";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";

const { can } = usePermissions();
const {
  fiscalPeriods,
  fiscalPeriodsLoaded,
  isLoading,
  errorMessage,
  successMessage,
  closeFiscalPeriod,
  reopenFiscalPeriod,
  clearMessages,
} = useFinance("fiscal_periods");

const pendingAction = ref<{
  mode: "close" | "reopen";
  period: FiscalPeriod;
} | null>(null);

const activeFiscalYear = computed(() => fiscalPeriods.value[0]?.fiscal_year ?? null);
const closedCount = computed(() => fiscalPeriods.value.filter((p) => p.is_closed).length);
const openCount = computed(() => fiscalPeriods.value.length - closedCount.value);

function promptAction(mode: "close" | "reopen", period: FiscalPeriod) {
  clearMessages();
  pendingAction.value = { mode, period };
}

async function confirmPeriodAction() {
  if (!pendingAction.value) return;
  const { mode, period } = pendingAction.value;
  try {
    if (mode === "close") {
      await closeFiscalPeriod({
        fiscal_year: period.fiscal_year,
        fiscal_period: period.fiscal_period,
      });
    } else {
      await reopenFiscalPeriod({
        fiscal_year: period.fiscal_year,
        fiscal_period: period.fiscal_period,
      });
    }
    pendingAction.value = null;
  } catch {
    // Error toast & state handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Fiscal Periods"
    subtitle="Monthly general ledger period controls, posting locks, and audit readiness."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!fiscalPeriodsLoaded && fiscalPeriods.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <template #title-badges>
      <span
        v-if="activeFiscalYear"
        class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-elevated border border-default text-xs font-mono font-semibold text-highlighted"
      >
        FY {{ activeFiscalYear }}
      </span>
      <span
        v-if="fiscalPeriods.length > 0"
        class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-success-50 border border-success-200 text-success-800 text-xs font-semibold"
      >
        {{ openCount }} open
      </span>
      <span
        v-if="closedCount > 0"
        class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-elevated border border-default text-toned text-xs font-semibold"
      >
        {{ closedCount }} closed
      </span>
    </template>

    <div class="card table-card" tabindex="0" role="region" aria-label="Fiscal periods table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Fiscal Year</th>
            <th>Period</th>
            <th>Start Date</th>
            <th>End Date</th>
            <th>Status</th>
            <th v-if="can('finance:manage_periods')" class="text-right">Controls</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="period in fiscalPeriods" :key="`${period.fiscal_year}-${period.fiscal_period}`">
            <td class="code-cell">{{ period.fiscal_year }}</td>
            <td class="font-semibold text-highlighted tabular-nums">
              Period {{ period.fiscal_period }}
            </td>
            <td class="tabular-nums text-toned">{{ period.start_date }}</td>
            <td class="tabular-nums text-toned">{{ period.end_date }}</td>
            <td>
              <StatusBadge :status="period.is_closed ? 'closed' : 'open'" />
            </td>
            <td v-if="can('finance:manage_periods')" class="text-right whitespace-nowrap">
              <button
                v-if="!period.is_closed"
                type="button"
                class="btn btn-secondary btn-xs inline-flex items-center gap-1"
                :disabled="isLoading"
                @click="promptAction('close', period)"
              >
                <Lock :size="12" aria-hidden="true" />
                <span>Close Period</span>
              </button>
              <button
                v-else
                type="button"
                class="btn btn-soft-warning btn-xs inline-flex items-center gap-1"
                :disabled="isLoading"
                @click="promptAction('reopen', period)"
              >
                <LockOpen :size="12" aria-hidden="true" />
                <span>Reopen Period</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <ModalDialog
      :show="Boolean(pendingAction)"
      :title="
        pendingAction?.mode === 'close' ? 'Close Fiscal Period' : 'Reopen Fiscal Period'
      "
      max-width="460px"
      :error-message="errorMessage"
      @close="pendingAction = null"
    >
      <p v-if="pendingAction" class="text-sm text-toned leading-relaxed m-0">
        <template v-if="pendingAction.mode === 'close'">
          Close <strong>{{ pendingAction.period.fiscal_year }} Period {{ pendingAction.period.fiscal_period }}</strong>
          ({{ pendingAction.period.start_date }} to {{ pendingAction.period.end_date }})?
          Once closed, new journal entries and ledger postings cannot be recorded in this period.
        </template>
        <template v-else>
          Reopen <strong>{{ pendingAction.period.fiscal_year }} Period {{ pendingAction.period.fiscal_period }}</strong>
          ({{ pendingAction.period.start_date }} to {{ pendingAction.period.end_date }})?
          Authorized users will be able to post journal entries into this period again.
        </template>
      </p>

      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="pendingAction = null"
        >
          Cancel
        </button>
        <button
          type="button"
          :class="pendingAction?.mode === 'close' ? 'btn btn-primary' : 'btn btn-danger'"
          :disabled="isLoading"
          @click="confirmPeriodAction"
        >
          {{
            isLoading
              ? "Applying..."
              : pendingAction?.mode === "close"
                ? "Confirm Close"
                : "Confirm Reopen"
          }}
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
