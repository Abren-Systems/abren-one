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
  <header class="app-header">
    <div class="header-left">
      <router-link to="/" class="brand-logo" title="Abren One Home">
        <div class="logo-icon-box">
          <Shield class="logo-svg" :size="20" />
        </div>
        <div class="brand-titles">
          <span class="logo-text">Abren One</span>
          <span class="version-badge">v0.1.0</span>
        </div>
      </router-link>
    </div>

    <div class="header-right" v-if="authStore.isAuthenticated">
      <!-- Tenant Selector -->
      <div class="tenant-selector" v-if="tenantStore.organizations.length > 0">
        <label for="org-select" class="sr-only">Active Organization</label>
        <Building2 class="org-icon" :size="16" />
        <select
          id="org-select"
          class="org-dropdown"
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
        <ChevronDown class="chevron-icon" :size="14" />
      </div>

      <!-- User Profile -->
      <div class="user-profile">
        <div class="avatar-badge">
          {{ userInitials }}
        </div>
        <div class="user-meta">
          <span class="user-name">{{ authStore.user?.first_name || authStore.user?.username }}</span>
          <span class="header-role-badge">{{ currentRole }}</span>
        </div>
        <button
          type="button"
          class="btn btn-secondary btn-sm logout-btn"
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
      <form @submit.prevent="createOrg" class="modal-form">
        <p class="modal-desc">Create a new organizational tenant boundary for your operations and humanitarian teams.</p>

        <div v-if="orgError" class="form-error-banner" role="alert">{{ orgError }}</div>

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
          <span class="field-hint">Lowercase letters, numbers and hyphens only. Used for API routing and subdomain mapping.</span>
        </div>

        <div class="modal-actions">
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

<style scoped>
.app-header {
  height: 64px;
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1.75rem;
  position: sticky;
  top: 0;
  z-index: 40;
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.03);
}

.brand-logo {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  text-decoration: none;
}

.logo-icon-box {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #2563eb, #4f46e5);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  box-shadow: 0 2px 4px 0 rgb(37 99 235 / 0.25);
}

.brand-titles {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.logo-text {
  font-weight: 700;
  font-size: 1.1875rem;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.version-badge {
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--color-primary);
  background-color: var(--color-primary-light);
  border: 1px solid var(--color-primary-border);
  padding: 0.125rem 0.375rem;
  border-radius: var(--radius-xs);
  letter-spacing: 0.02em;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.tenant-selector {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background-color: #f8fafc;
  padding: 0.4375rem 0.875rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  transition: all 0.15s ease;
  position: relative;
}

.tenant-selector:hover {
  background-color: #f1f5f9;
  border-color: var(--color-border-hover);
}

.org-icon {
  color: var(--color-primary);
  flex-shrink: 0;
}

.chevron-icon {
  color: var(--color-text-dim);
  pointer-events: none;
  flex-shrink: 0;
}

.org-dropdown {
  border: none;
  background: transparent;
  font-weight: 600;
  font-size: 0.84375rem;
  color: var(--color-text);
  cursor: pointer;
  outline: none;
  appearance: none;
  padding-right: 0.25rem;
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding-left: 0.5rem;
  border-left: 1px solid var(--color-border);
}

.avatar-badge {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #f1f5f9;
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 0.75rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  letter-spacing: 0.02em;
}

.user-meta {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.user-name {
  font-size: 0.84375rem;
  font-weight: 600;
  color: var(--color-text);
  line-height: 1.1;
}

.header-role-badge {
  font-size: 0.6875rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
}

.logout-btn {
  margin-left: 0.25rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.modal-desc {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  line-height: 1.4;
}

.form-error-banner {
  background-color: var(--color-danger-light);
  border: 1px solid var(--color-danger-border);
  color: var(--color-danger-text);
  border-radius: var(--radius-md);
  padding: 0.75rem 1rem;
  font-size: 0.875rem;
}

.field-hint {
  display: block;
  font-size: 0.75rem;
  color: var(--color-text-dim);
  margin-top: 0.375rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 0.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--color-border);
}
</style>
