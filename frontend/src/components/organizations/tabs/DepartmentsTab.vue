<script setup lang="ts">
import { computed, ref } from "vue";
import type { Department } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import { usePermissions } from "@/composables/usePermissions";

const props = defineProps<{
  departments: Department[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateDepartment"): void;
}>();

const searchQuery = ref("");

const filteredDepartments = computed(() => {
  const q = searchQuery.value.toLowerCase();
  return props.departments.filter(
    (d) =>
      d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)
  );
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-105">
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search departments by name or code..."
          class="search-input"
        />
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

    <div v-else class="card table-card">
      <table class="data-table">
        <thead>
          <tr>
            <th>Department Name</th>
            <th>Code</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in filteredDepartments" :key="d.id">
            <td><strong>{{ d.name }}</strong></td>
            <td class="code-cell">{{ d.code }}</td>
            <td>
              <StatusBadge :status="d.is_active ? 'active' : 'inactive'" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
