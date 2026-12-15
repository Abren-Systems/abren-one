<script setup lang="ts">
import { computed } from "vue";
import { Search } from "@lucide/vue";
import type { ListDeliveriesParams } from "@/api/modules/beneficiaries";
import type { ServiceDelivery } from "@/types/beneficiary";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

withDefaults(
  defineProps<{
    deliveries: ServiceDelivery[];
    page?: number;
    pageSize?: number;
    totalItems?: number;
    isLoading?: boolean;
  }>(),
  {
    page: 1,
    pageSize: 25,
    totalItems: undefined,
    isLoading: false,
  }
);

const emit = defineEmits<{
  (e: "openRecordDelivery"): void;
  (e: "inspectDelivery", delivery: ServiceDelivery): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListDeliveriesParams): void;
  (e: "initialFilters", filters: ListDeliveriesParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedType = useUrlQueryParam("service_type", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedType.value !== "all"
);

useServerFilters<ListDeliveriesParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    service_type: selectedType.value !== "all" ? selectedType.value : undefined,
  }),
  immediateSources: [selectedType],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-130">
        <div class="search-input-wrap flex-2">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search by recipient or service..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedType" class="filter-select flex-1">
          <option value="all">All Service Types</option>
          <option value="food_assistance">Food Assistance</option>
          <option value="medical_support">Medical Support</option>
          <option value="cash_transfer">Cash Transfer</option>
          <option value="education_training">Education & Training</option>
          <option value="shelter_wash">Shelter / WASH</option>
        </select>
      </div>

      <button
        v-if="can('beneficiaries:record_delivery')"
        type="button"
        class="btn btn-primary"
        @click="emit('openRecordDelivery')"
      >
        + Record Delivery
      </button>
    </div>

    <div v-if="deliveries.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Delivery Events"
        :message="
          !hasActiveFilters
            ? 'No aid distributions or service deliveries recorded yet. Record assistance provided to registered beneficiaries.'
            : 'No deliveries match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Service deliveries table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Beneficiary Recipient</th>
              <th>Service Type</th>
              <th class="num-col">Quantity</th>
              <th>Delivery Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="d in deliveries"
              :key="d.id"
              class="cursor-pointer"
              @click="emit('inspectDelivery', d)"
            >
              <td><strong>{{ d.beneficiary_name }}</strong></td>
              <td>
                <span class="inline-block px-2 py-0.5 bg-elevated rounded-sm text-xs font-semibold text-muted capitalize">
                  {{ d.service_type.replace('_', ' ') }}
                </span>
              </td>
              <td class="num-col font-mono font-semibold">
                {{ d.quantity }} {{ d.unit }}
              </td>
              <td>{{ d.delivery_date }}</td>
              <td>
                <StatusBadge :status="d.status" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? deliveries.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
