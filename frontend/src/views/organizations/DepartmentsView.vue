<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { type CreateDepartmentPayload } from "@/api/modules/organizations";
import { useOrganizations } from "@/composables/useOrganizations";
import type { Department } from "@/types/organization";
import PageShell from "@/components/common/PageShell.vue";
import DepartmentsTable from "@/components/organizations/DepartmentsTable.vue";
import CreateDepartmentModal from "@/components/organizations/modals/CreateDepartmentModal.vue";

const router = useRouter();

const {
  departments,
  departmentsLoaded,
  departmentsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createDepartment,
  clearMessages,
} = useOrganizations("departments");

const showCreate = ref(false);

function openCreate() {
  clearMessages();
  showCreate.value = true;
}

function handleInspect(dept: Department) {
  void router.push(`/organizations/departments/${dept.id}`);
}

async function handleCreate(payload: CreateDepartmentPayload) {
  try {
    await createDepartment(payload);
    showCreate.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Departments"
    subtitle="Functional units and reporting structures."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!departmentsLoaded && departments.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <DepartmentsTable
      :departments="departments"
      :page="departmentsPagination.page"
      :page-size="departmentsPagination.pageSize"
      :total-items="departmentsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="departmentsPagination.setPage"
      @update:page-size="departmentsPagination.setPageSize"
      @filters-change="departmentsPagination.setFilters"
      @initial-filters="departmentsPagination.initFilters"
      @open-create-department="openCreate"
      @inspect-department="handleInspect"
    />

    <CreateDepartmentModal
      :open="showCreate"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreate = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
