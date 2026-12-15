<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowUpRight, FileText } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { financeApi } from "@/api/modules/finance";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type { JournalEntryDetail } from "@/types/finance";
import PageShell from "@/components/common/PageShell.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import ReverseJournalEntryModal from "@/components/finance/modals/ReverseJournalEntryModal.vue";

const route = useRoute();
const router = useRouter();
const toastStore = useToastStore();
const { can } = usePermissions();

const entryId = computed(() => String(route.params.id || ""));
const entry = ref<JournalEntryDetail | null>(null);
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showReverseModal = ref(false);

async function loadEntry() {
  if (!entryId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    entry.value = await financeApi.getJournalEntry(entryId.value);
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load journal entry.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handlePost() {
  if (!entry.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    await financeApi.postJournalEntry(entry.value.id);
    toastStore.success("Journal entry posted to General Ledger.");
    await loadEntry();
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to post journal entry.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleReverse(id: string, reason: string) {
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    const res = await financeApi.reverseJournalEntry(id, reason);
    toastStore.success(`Entry reversed (${res.reversal_entry_number}).`);
    showReverseModal.value = false;
    await loadEntry();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to reverse journal entry.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(entryId, loadEntry);
onMounted(loadEntry);
</script>

<template>
  <PageShell
    :title="entry ? `Journal ${entry.entry_number}` : 'Journal Entry'"
    :subtitle="entry ? `${entry.entry_date} · ${entry.currency} ${entry.total_debits}` : 'Double-entry ledger voucher'"
    :back-to="{ label: 'Back to Journal', to: '/finance/journal' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!entry"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <div v-if="entry" class="flex items-center gap-2 flex-wrap">
        <StatusBadge :status="entry.status" />
        <button
          v-if="entry.reversal_of_id"
          type="button"
          class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-error-200 bg-error-50 text-error-700 text-xs font-semibold cursor-pointer"
          @click="router.push(`/finance/journal/${entry.reversal_of_id}`)"
        >
          <span>Reversal Entry</span>
          <ArrowUpRight :size="12" aria-hidden="true" />
        </button>
      </div>
    </template>

    <template #actions>
      <button
        v-if="entry?.status === 'draft' && can('finance:post_entry')"
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isLoading"
        @click="handlePost"
      >
        Post to Ledger
      </button>
      <button
        v-else-if="entry?.status === 'posted' && can('finance:reverse_entry')"
        type="button"
        class="btn btn-soft-danger btn-sm"
        :disabled="isLoading"
        @click="errorMessage = null; fieldErrors = {}; showReverseModal = true"
      >
        Reverse Entry
      </button>
    </template>

    <div v-if="entry" class="flex flex-col gap-5">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div class="card md:col-span-2 flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Voucher Summary</h2>
          <p class="text-sm text-toned leading-relaxed">{{ entry.memo }}</p>
        </div>

        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Posting Metadata</h2>
          <dl class="flex flex-col gap-2.5 text-sm">
            <div class="flex justify-between gap-2">
              <dt class="text-muted">Entry Date</dt>
              <dd class="font-medium text-highlighted tabular-nums">{{ entry.entry_date }}</dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-muted">Fiscal Period</dt>
              <dd class="font-medium text-highlighted tabular-nums">
                FY {{ entry.fiscal_year }} · P{{ entry.fiscal_period }}
              </dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-muted">Posted At</dt>
              <dd class="font-medium text-highlighted tabular-nums">
                {{ entry.posted_at ? new Date(entry.posted_at).toLocaleString() : "Unposted Draft" }}
              </dd>
            </div>
            <div class="flex justify-between gap-2">
              <dt class="text-muted flex items-center gap-1">
                <FileText :size="14" aria-hidden="true" />
                <span>Source Doc</span>
              </dt>
              <dd class="font-mono text-highlighted">{{ entry.source_document || "—" }}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div class="card table-card" tabindex="0" role="region" aria-label="Journal entry lines">
        <table class="data-table">
          <thead>
            <tr>
              <th>Account Code</th>
              <th>Account Name</th>
              <th>Line Memo</th>
              <th class="num-col">Debit ({{ entry.currency }})</th>
              <th class="num-col">Credit ({{ entry.currency }})</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="line in entry.lines" :key="line.id">
              <td class="code-cell">{{ line.account_code }}</td>
              <td><strong>{{ line.account_name }}</strong></td>
              <td class="text-muted">{{ line.memo || "—" }}</td>
              <td class="num-col font-mono tabular-nums">
                {{ Number(line.debit) > 0 ? Number(line.debit).toFixed(2) : "—" }}
              </td>
              <td class="num-col font-mono tabular-nums">
                {{ Number(line.credit) > 0 ? Number(line.credit).toFixed(2) : "—" }}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-t-2 border-default bg-muted/50 font-semibold">
              <td colspan="3" class="text-right text-muted">Totals</td>
              <td class="num-col font-mono text-highlighted tabular-nums">
                {{ Number(entry.total_debits).toFixed(2) }}
              </td>
              <td class="num-col font-mono text-highlighted tabular-nums">
                {{ Number(entry.total_credits).toFixed(2) }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <ReverseJournalEntryModal
      :open="showReverseModal"
      :entry="
        entry
          ? {
              ...entry,
              total_amount: entry.total_debits,
            }
          : null
      "
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showReverseModal = false"
      @confirm="handleReverse"
    />
  </PageShell>
</template>
