<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { ArrowUpRight, Search } from "@lucide/vue";
import type { ListVendorsParams } from "@/api/modules/procurement";
import type { Vendor } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { handleRowClick } from "@/composables/useRowNavigation";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const router = useRouter();

withDefaults(
  defineProps<{
    vendors: Vendor[];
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
  (e: "create-vendor"): void;
  (e: "edit-vendor", vendor: Vendor): void;
  (e: "deactivate-vendor", vendor: Vendor): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListVendorsParams): void;
  (e: "initialFilters", filters: ListVendorsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedType = useUrlQueryParam("type", "all");
const selectedStatus = useUrlQueryParam("status", "all");

const hasActiveFilters = computed(
  () =>
    Boolean(searchQuery.value.trim()) ||
    selectedType.value !== "all" ||
    selectedStatus.value !== "all"
);

useServerFilters<ListVendorsParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    vendor_type: selectedType.value !== "all" ? selectedType.value : undefined,
    is_active:
      selectedStatus.value === "all" ? undefined : selectedStatus.value === "active",
  }),
  immediateSources: [selectedType, selectedStatus],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-150">
        <div class="search-input-wrap flex-2">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search vendors by name, tax ID, or contact..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedType" class="filter-select flex-1" aria-label="Filter by category">
          <option value="all">All Categories</option>
          <option value="goods">Goods</option>
          <option value="services">Services</option>
          <option value="consulting">Consulting</option>
        </select>
        <select v-model="selectedStatus" class="filter-select flex-1" aria-label="Filter by status">
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
      </div>
      <button
        v-if="can('procurement:create_vendor')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-vendor')"
      >
        + New Vendor
      </button>
    </div>

    <div v-if="vendors.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Vendors Found"
        :message="
          !hasActiveFilters
            ? 'No commercial vendors registered yet. Add approved vendors to create purchase orders.'
            : 'No vendors match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Vendors table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Category</th>
              <th>Tax ID</th>
              <th>Contact</th>
              <th>Email</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="v in vendors"
              :key="v.id"
              class="cursor-pointer"
              @click="handleRowClick($event, () => router.push(`/procurement/vendors/${v.id}`))"
            >
              <td>
                <router-link
                  :to="`/procurement/vendors/${v.id}`"
                  class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline"
                >
                  <span>{{ v.name }}</span>
                  <ArrowUpRight :size="12" aria-hidden="true" />
                </router-link>
              </td>
              <td class="capitalize">{{ v.vendor_type }}</td>
              <td class="code-cell">{{ v.tax_id || "—" }}</td>
              <td>{{ v.contact_name || "—" }}</td>
              <td>{{ v.email || "—" }}</td>
              <td>
                <StatusBadge :status="v.is_active ? 'active' : 'deactivated'" />
              </td>
              <td>
                <div class="flex gap-1.5 flex-wrap">
                  <button
                    v-if="can('procurement:create_vendor')"
                    type="button"
                    class="btn btn-secondary btn-xs"
                    @click="emit('edit-vendor', v)"
                  >
                    Edit
                  </button>
                  <button
                    v-if="v.is_active && can('procurement:deactivate_vendor')"
                    type="button"
                    class="btn btn-soft-danger btn-xs"
                    @click="emit('deactivate-vendor', v)"
                  >
                    Deactivate
                  </button>
                  <span
                    v-if="
                      !can('procurement:create_vendor') &&
                      !(v.is_active && can('procurement:deactivate_vendor'))
                    "
                    class="text-xs text-dimmed"
                  >
                    —
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? vendors.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
