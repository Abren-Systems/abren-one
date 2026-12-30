<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Building2 } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { organizationsApi } from "@/api/modules/organizations";
import type { Branch, Department } from "@/types/organization";
import PageShell from "@/components/common/PageShell.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";

const route = useRoute();
const departmentId = computed(() => String(route.params.id || ""));

const department = ref<Department | null>(null);
const branch = ref<Branch | null>(null);
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);

async function loadDepartmentDetail() {
  if (!departmentId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  branch.value = null;
  try {
    const deptRes = await organizationsApi.getDepartment(departmentId.value);
    department.value = deptRes;
    if (deptRes.branch_id) {
      const branchesPage = await organizationsApi.getBranches({ limit: 500 }).catch(() => null);
      branch.value = branchesPage?.results.find((b) => b.id === deptRes.branch_id) ?? null;
    }
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load department details.").message;
  } finally {
    isLoading.value = false;
  }
}

watch(departmentId, loadDepartmentDetail);
onMounted(loadDepartmentDetail);
</script>

<template>
  <PageShell
    :title="department?.name || 'Department Details'"
    :subtitle="department ? `${department.code} · Functional organizational unit` : 'Organizational department profile'"
    :back-to="{ label: 'Back to Departments', to: '/organizations/departments' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!department"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <StatusBadge v-if="department" :status="department.is_active ? 'active' : 'inactive'" />
    </template>

    <div v-if="department" class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div class="card flex flex-col gap-3">
        <h2 class="text-base font-semibold text-highlighted">Department Profile</h2>
        <dl class="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt class="text-xs text-muted">Name</dt>
            <dd class="font-semibold text-highlighted mt-0.5">{{ department.name }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted">Code</dt>
            <dd class="code-cell mt-0.5">{{ department.code }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted">Status</dt>
            <dd class="mt-0.5">
              <StatusBadge :status="department.is_active ? 'active' : 'inactive'" />
            </dd>
          </div>
        </dl>
      </div>

      <div class="card flex flex-col gap-3">
        <h2 class="text-base font-semibold text-highlighted">Branch Scope</h2>
        <div class="flex items-center gap-2.5 text-sm text-toned">
          <Building2 :size="16" class="text-muted shrink-0" aria-hidden="true" />
          <span v-if="branch" class="font-medium text-highlighted">
            {{ branch.name }} <span class="code-cell ml-1">{{ branch.code }}</span>
          </span>
          <span v-else-if="department.branch_id" class="font-mono text-xs text-toned">
            {{ department.branch_id }}
          </span>
          <span v-else class="font-medium text-highlighted">Organization-wide</span>
        </div>
      </div>
    </div>
  </PageShell>
</template>
