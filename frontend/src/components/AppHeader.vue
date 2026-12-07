<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { Building2, LogOut, ChevronDown, Shield } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import ModalDialog from "@/components/common/ModalDialog.vue";

const authStore = useAuthStore();
const tenantStore = useTenantStore();
const toastStore = useToastStore();
const router = useRouter();

const showOrgModal = ref(false);
const newOrgName = ref("");
const newOrgSlug = ref("");
const isCreatingOrg = ref(false);
const orgError = ref<string | null>(null);

const userInitials = computed(() => {
  const u = authStore.user;
  if (!u) return "U";
  if (u.first_name && u.last_name) {
    return `${u.first_name[0]}${u.last_name[0]}`.toUpperCase();
  }
  return (u.first_name || u.username || "U").slice(0, 2).toUpperCase();
});

const currentRole = computed(() => {
  return tenantStore.currentOrganization?.role || "member";
});

async function handleLogout() {
  await authStore.logout();
  router.push({ name: "login" });
}

function onOrgChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  if (target.value === "__NEW__") {
    showOrgModal.value = true;
    orgError.value = null;
    newOrgName.value = "";
    newOrgSlug.value = "";
    target.value = tenantStore.currentOrganizationId || "";
  } else {
    tenantStore.selectOrganization(target.value);
    window.location.reload();
  }
}

function closeOrgModal() {
  showOrgModal.value = false;
  orgError.value = null;
  newOrgName.value = "";
  newOrgSlug.value = "";
}

async function createOrg() {
  if (!newOrgName.value.trim() || !newOrgSlug.value.trim()) return;
  orgError.value = null;
  try {
    isCreatingOrg.value = true;
    await tenantStore.provisionOrganization(newOrgName.value.trim(), newOrgSlug.value.trim());
    toastStore.success(`Organization "${newOrgName.value.trim()}" provisioned successfully.`);
    closeOrgModal();
    window.location.reload();
  } catch (err: any) {
    orgError.value = err?.data?.detail || err?.message || "Failed to provision organization.";
  } finally {
    isCreatingOrg.value = false;
  }
}
</script>

<template>
  <header
    class="h-(--spacing-header) bg-default border-b border-default flex items-center justify-between px-7 sticky top-0 z-40 shadow-xs"
  >
    <div>
      <router-link to="/" class="flex items-center gap-3 no-underline" title="Abren One Home">
        <div
          class="size-8.5 rounded-md bg-linear-to-br from-primary-600 to-secondary-600 flex items-center justify-center text-inverted shadow-sm"
        >
          <Shield :size="20" />
        </div>
        <div class="flex items-center gap-2">
          <span class="font-bold text-[1.1875rem] tracking-tight text-highlighted">Abren One</span>
          <span
            class="text-[0.6875rem] font-semibold text-primary bg-primary-50 border border-primary-200 px-1.5 py-0.5 rounded-xs tracking-wide"
          >
            v0.1.0
          </span>
        </div>
      </router-link>
    </div>

    <div class="flex items-center gap-6" v-if="authStore.isAuthenticated">
      <!-- Tenant Selector -->
      <div
        class="flex items-center gap-2 bg-muted hover:bg-elevated px-3.5 py-1.75 rounded-md border border-default hover:border-accented transition-colors duration-150 relative"
        v-if="tenantStore.organizations.length > 0"
      >
        <label for="org-select" class="sr-only">Active Organization</label>
        <Building2 class="text-primary shrink-0" :size="16" />
        <select
          id="org-select"
          class="border-0 bg-transparent font-semibold text-[0.84375rem] text-highlighted cursor-pointer outline-none appearance-none pr-1"
          :value="tenantStore.currentOrganizationId || ''"
          @change="onOrgChange"
        >
          <option
            v-for="org in tenantStore.organizations"
            :key="org.organization_id"
            :value="org.organization_id"
          >
            {{ org.name }} ({{ org.role }})
          </option>
          <option value="__NEW__">+ Provision New Organization...</option>
        </select>
        <ChevronDown class="text-dimmed pointer-events-none shrink-0" :size="14" />
      </div>

      <!-- User Profile -->
      <div class="flex items-center gap-3.5 pl-2 border-l border-default">
        <div
          class="size-8 rounded-full bg-elevated border border-default text-toned text-xs font-bold flex items-center justify-center tracking-wide"
        >
          {{ userInitials }}
        </div>
        <div class="flex flex-col gap-0.5">
          <span class="text-[0.84375rem] font-semibold text-highlighted leading-none">
            {{ authStore.user?.first_name || authStore.user?.username }}
          </span>
          <span class="text-[0.6875rem] font-medium uppercase tracking-wider text-muted">
            {{ currentRole }}
          </span>
        </div>
        <button
          type="button"
          class="btn btn-secondary btn-sm ml-1"
          @click="handleLogout"
          title="Sign out of your session"
        >
          <LogOut :size="14" />
          <span>Log Out</span>
        </button>
      </div>
    </div>

    <!-- Provision Org Modal -->
    <ModalDialog :show="showOrgModal" title="Provision New Organization" @close="closeOrgModal">
      <form @submit.prevent="createOrg" class="flex flex-col gap-5">
        <p class="text-sm text-muted leading-snug">
          Create a new organizational tenant boundary for your operations and humanitarian teams.
        </p>

        <div
          v-if="orgError"
          class="bg-error-50 border border-error-200 text-error-800 rounded-md px-4 py-3 text-sm"
          role="alert"
        >
          {{ orgError }}
        </div>

        <div class="form-group">
          <label class="form-label" for="org-name">Organization Name *</label>
          <input
            id="org-name"
            v-model="newOrgName"
            type="text"
            class="form-input"
            required
            placeholder="e.g. Sahel Drought Relief"
            :disabled="isCreatingOrg"
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="org-slug">Slug Identifier *</label>
          <input
            id="org-slug"
            v-model="newOrgSlug"
            type="text"
            class="form-input"
            required
            placeholder="e.g. sahel-drought-relief"
            :disabled="isCreatingOrg"
          />
          <span class="block text-xs text-dimmed mt-1.5">
            Lowercase letters, numbers and hyphens only. Used for API routing and subdomain mapping.
          </span>
        </div>

        <div class="flex justify-end gap-3 mt-2 pt-5 border-t border-default">
          <button
            type="button"
            class="btn btn-secondary"
            @click="closeOrgModal"
            :disabled="isCreatingOrg"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="isCreatingOrg || !newOrgName.trim() || !newOrgSlug.trim()"
          >
            {{ isCreatingOrg ? "Creating..." : "Provision Organization" }}
          </button>
        </div>
      </form>
    </ModalDialog>
  </header>
</template>
