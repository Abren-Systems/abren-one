<script setup lang="ts">
import { ref } from "vue";
import { useOrganizations } from "@/composables/useOrganizations";
import type { CreateDepartmentPayload } from "@/api/modules/organizations";
import PageShell from "@/components/common/PageShell.vue";
import DepartmentsTable from "@/components/organizations/DepartmentsTable.vue";
import CreateDepartmentModal from "@/components/organizations/modals/CreateDepartmentModal.vue";

const { departments, isLoading, errorMessage, successMessage, createDepartment, clearMessages } =
  useOrganizations("departments");

const showCreate = ref(false);

async function handleCreate(payload: CreateDepartmentPayload) {
  await createDepartment(payload);
  showCreate.value = false;
}
</script>

<template>
  <PageShell
    title="Departments"
    subtitle="Functional units and reporting structures."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="departments.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <DepartmentsTable
      :departments="departments"
      :is-loading="isLoading"
      @open-create-department="showCreate = true"
    />

    <CreateDepartmentModal
      :open="showCreate"
      :is-loading="isLoading"
      @close="showCreate = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
