<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Donor } from "@/types/fundraising";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  donors: Donor[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateDonor"): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedType = useUrlQueryParam("type", "all");
const page = ref(1);
const pageSize = ref(25);

const filteredDonors = computed(() => {
  return props.donors.filter((d) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch =
      d.name.toLowerCase().includes(q) ||
      (d.email && d.email.toLowerCase().includes(q));
    const matchesType =
      selectedType.value === "all" || d.donor_type === selectedType.value;
    return matchesSearch && matchesType;
  });
});

watch([searchQuery, selectedType], () => {
  page.value = 1;
});

const pagedDonors = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredDonors.value.slice(start, start + pageSize.value);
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
            placeholder="Search donors by name or email..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedType" class="filter-select flex-1">
          <option value="all">All Types</option>
          <option value="foundation">Foundation</option>
          <option value="individual">Individual</option>
          <option value="corporation">Corporation</option>
          <option value="government">Government</option>
        </select>
      </div>

      <button
        v-if="can('fundraising:create_donor')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateDonor')"
      >
        + Add Supporter / Donor
      </button>
    </div>

    <div v-if="filteredDonors.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Donors Found"
        :message="
          donors.length === 0
            ? 'No supporters or institutional donors registered yet. Add a donor profile to track pledges and grants.'
            : 'No donors match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Donors table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in pagedDonors" :key="d.id">
              <td><strong>{{ d.name }}</strong></td>
              <td>
                <span class="type-pill inline-block px-2 py-0.5 bg-elevated rounded-sm text-xs font-semibold text-muted capitalize">
                  {{ d.donor_type }}
                </span>
              </td>
              <td>{{ d.email || "—" }}</td>
              <td>{{ d.phone || "—" }}</td>
              <td>
                <StatusBadge :status="d.status || (d.is_active ? 'active' : 'inactive')" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredDonors.length"
      />
    </div>
  </div>
</template>
