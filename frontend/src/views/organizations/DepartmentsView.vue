<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { organizationsApi, type CreateDepartmentPayload } from "@/api/modules/organizations";
import { useOrganizations } from "@/composables/useOrganizations";
import type { Department } from "@/types/organization";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import DepartmentsTable from "@/components/organizations/DepartmentsTable.vue";
import CreateDepartmentModal from "@/components/organizations/modals/CreateDepartmentModal.vue";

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
const inspectedDepartment = ref<Department | null>(null);

function openCreate() {
  clearMessages();
  showCreate.value = true;
}

async function handleInspect(dept: Department) {
  clearMessages();
  try {
    inspectedDepartment.value = await organizationsApi.getDepartment(dept.id);
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load department details.").message;
  }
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

    <ModalDialog
      :show="Boolean(inspectedDepartment)"
      :title="inspectedDepartment ? inspectedDepartment.name : 'Department'"
      max-width="460px"
      @close="inspectedDepartment = null"
    >
      <dl v-if="inspectedDepartment" class="grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt class="text-xs text-muted">Code</dt>
          <dd class="code-cell mt-0.5">{{ inspectedDepartment.code }}</dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Status</dt>
          <dd class="mt-0.5">
            <StatusBadge :status="inspectedDepartment.is_active ? 'active' : 'inactive'" />
          </dd>
        </div>
        <div class="col-span-2">
          <dt class="text-xs text-muted">Branch Scope</dt>
          <dd class="font-mono text-xs text-toned mt-0.5">
            {{ inspectedDepartment.branch_id || "Organization-wide" }}
          </dd>
        </div>
      </dl>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="inspectedDepartment = null">
          Close
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
