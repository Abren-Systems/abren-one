<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Department } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  departments: Department[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateDepartment"): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const page = ref(1);
const pageSize = ref(25);

const filteredDepartments = computed(() => {
  const q = searchQuery.value.toLowerCase();
  return props.departments.filter(
    (d) =>
      d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)
  );
});

watch(searchQuery, () => {
  page.value = 1;
});

const pagedDepartments = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredDepartments.value.slice(start, start + pageSize.value);
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-105">
        <div class="search-input-wrap">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search departments by name or code..."
            class="search-input search-input--with-icon"
          />
        </div>
      </div>

      <button
        v-if="can('org:create_department')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateDepartment')"
      >
        + Add Department
      </button>
    </div>

    <div v-if="filteredDepartments.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Departments Found"
        :message="
          departments.length === 0
            ? 'No functional departments registered yet. Add departments to organize teams and reporting lines.'
            : 'No departments match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Departments table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Department Name</th>
              <th>Code</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in pagedDepartments" :key="d.id">
              <td><strong>{{ d.name }}</strong></td>
              <td class="code-cell">{{ d.code }}</td>
              <td>
                <StatusBadge :status="d.is_active ? 'active' : 'inactive'" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredDepartments.length"
      />
    </div>
  </div>
</template>
