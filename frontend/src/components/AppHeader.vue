<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from "vue";
import { routeLocationKey, routerKey } from "vue-router";
import { Building2, LogOut, ChevronDown, ChevronRight, Menu, Search, Shield } from "@lucide/vue";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { parseApiError } from "@/api/client";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import CommandPalette from "@/components/common/CommandPalette.vue";

const emit = defineEmits<{
  (e: "open-mobile-nav"): void;
}>();

const authStore = useAuthStore();
const tenantStore = useTenantStore();
const toastStore = useToastStore();
const route = inject(routeLocationKey, null);
const router = inject(routerKey, null);

const showQuickJump = ref(false);

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    showQuickJump.value = !showQuickJump.value;
  }
}

onMounted(() => {
  window.addEventListener("keydown", onGlobalKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onGlobalKeydown);
});

const routeMeta = computed(
  () =>
    (route?.meta as
      | { moduleLabel?: string; modulePath?: string; registerLabel?: string }
      | undefined) ?? {}
);

const showOrgModal = ref(false);
const newOrgName = ref("");
const newOrgSlug = ref("");
const isCreatingOrg = ref(false);
const orgError = ref<string | null>(null);
const orgFieldErrors = ref<Record<string, string>>({});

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
  router?.push({ name: "login" });
}

function onOrgChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  if (target.value === "__NEW__") {
    showOrgModal.value = true;
    orgError.value = null;
    orgFieldErrors.value = {};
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
  orgFieldErrors.value = {};
  newOrgName.value = "";
  newOrgSlug.value = "";
}

async function createOrg() {
  if (!newOrgName.value.trim() || !newOrgSlug.value.trim()) return;
  orgError.value = null;
  orgFieldErrors.value = {};
  try {
    isCreatingOrg.value = true;
    await tenantStore.provisionOrganization(newOrgName.value.trim(), newOrgSlug.value.trim());
    toastStore.success(`Organization "${newOrgName.value.trim()}" created.`);
    closeOrgModal();
    window.location.reload();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to create organization.");
    orgError.value = parsed.message;
    orgFieldErrors.value = parsed.fieldErrors;
  } finally {
    isCreatingOrg.value = false;
  }
}
</script>

<template>
  <header
    class="h-(--spacing-header) bg-default/95 backdrop-blur-xs border-b border-default flex items-center justify-between gap-3 px-4 sm:px-6 sticky top-0 z-30"
  >
    <div class="flex items-center gap-3 min-w-0">
      <button
        type="button"
        class="md:hidden inline-flex items-center justify-center size-8.5 rounded-sm border border-default bg-default text-toned hover:bg-muted cursor-pointer transition-colors"
        aria-label="Open navigation menu"
        @click="emit('open-mobile-nav')"
      >
        <Menu :size="17" />
      </button>

      <!-- Mobile & standalone header brand lockup (desktop sidebar displays full brand header) -->
      <router-link to="/" class="flex items-center gap-2.5 md:hidden no-underline shrink-0" title="AbrenOne Home">
        <div
          class="size-7.5 rounded-md bg-linear-to-br from-primary-600 to-secondary-600 flex items-center justify-center text-inverted shadow-xs"
        >
          <Shield :size="16" />
        </div>
        <span class="font-bold text-base tracking-tight text-highlighted">AbrenOne</span>
      </router-link>

      <!-- Desktop workspace breadcrumb -->
      <nav
        v-if="routeMeta.moduleLabel"
        aria-label="Breadcrumb"
        class="hidden md:flex items-center gap-1.5 text-[0.8125rem] min-w-0"
      >
        <router-link
          v-if="routeMeta.modulePath && routeMeta.registerLabel"
          :to="routeMeta.modulePath"
          class="text-muted hover:text-highlighted font-medium no-underline transition-colors truncate"
        >
          {{ routeMeta.moduleLabel }}
        </router-link>
        <span v-else class="font-semibold text-highlighted truncate">
          {{ routeMeta.moduleLabel }}
        </span>
        <template v-if="routeMeta.registerLabel">
          <ChevronRight :size="14" class="text-dimmed shrink-0" aria-hidden="true" />
          <span class="font-semibold text-highlighted truncate">
            {{ routeMeta.registerLabel }}
          </span>
        </template>
      </nav>
    </div>

    <div class="flex items-center gap-2 sm:gap-3 shrink-0" v-if="authStore.isAuthenticated">
      <!-- Quick Jump Search Trigger -->
      <button
        type="button"
        class="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-sm border border-default bg-muted/60 hover:bg-muted text-xs text-muted hover:text-highlighted cursor-pointer transition-colors"
        aria-label="Quick jump search"
        @click="showQuickJump = true"
      >
        <Search :size="13" aria-hidden="true" />
        <span class="hidden lg:inline">Quick jump</span>
        <kbd
          class="hidden xl:inline-block px-1.5 py-0.25 text-[0.625rem] font-mono bg-default border border-default rounded-xs text-dimmed"
        >
          ⌘K
        </kbd>
      </button>

      <!-- Tenant Selector -->
      <div
        class="flex items-center gap-2 bg-muted/60 hover:bg-muted px-2.5 py-1.5 rounded-sm border border-default hover:border-accented transition-colors duration-150 relative min-w-0"
        v-if="tenantStore.organizations.length > 0"
      >
        <label for="org-select" class="sr-only">Active Organization</label>
        <Building2 class="text-primary shrink-0" :size="15" />
        <select
          id="org-select"
          class="border-0 bg-transparent font-medium text-[0.8125rem] text-highlighted cursor-pointer outline-none appearance-none pr-1 max-w-44 sm:max-w-60 truncate"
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
          <option value="__NEW__">+ New Organization...</option>
        </select>
        <ChevronDown class="text-dimmed pointer-events-none shrink-0" :size="14" />
      </div>

      <!-- User Profile -->
      <div class="flex items-center gap-2.5 pl-2.5 border-l border-default">
        <router-link
          to="/account"
          class="flex items-center gap-2.5 px-1.5 py-1 rounded-sm hover:bg-muted/80 no-underline transition-colors"
          title="Manage profile and password"
          aria-label="Account settings"
        >
          <div
            class="hidden sm:flex size-7 rounded-full bg-elevated border border-default text-toned text-[0.6875rem] font-bold items-center justify-center tracking-wide shrink-0"
          >
            {{ userInitials }}
          </div>
          <div class="hidden xl:flex flex-col gap-0.5 text-left">
            <span class="text-[0.8125rem] font-semibold text-highlighted leading-none">
              {{ authStore.user?.first_name || authStore.user?.username }}
            </span>
            <span class="text-[0.625rem] font-semibold uppercase tracking-wider text-muted leading-none">
              {{ currentRole }}
            </span>
          </div>
        </router-link>
        <button
          type="button"
          class="btn btn-ghost btn-sm whitespace-nowrap text-toned hover:text-highlighted"
          @click="handleLogout"
          title="Sign out of your session"
        >
          <LogOut :size="14" />
          <span class="hidden sm:inline">Log Out</span>
        </button>
      </div>
    </div>

    <CommandPalette :show="showQuickJump" @close="showQuickJump = false" />

    <!-- Create Org Modal -->
    <ModalDialog :show="showOrgModal" title="New Organization" @close="closeOrgModal">
      <form @submit.prevent="createOrg" class="flex flex-col gap-5">
        <p class="text-sm text-muted leading-snug">
          Create a separate organization to manage its programs, finances, and inventory.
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
            :class="{ 'border-error!': orgFieldErrors.name }"
            required
            placeholder="e.g. Sahel Drought Relief"
            :disabled="isCreatingOrg"
          />
          <FormFieldError :error="orgFieldErrors.name" />
        </div>

        <div class="form-group">
          <label class="form-label" for="org-slug">Slug Identifier *</label>
          <input
            id="org-slug"
            v-model="newOrgSlug"
            type="text"
            class="form-input"
            :class="{ 'border-error!': orgFieldErrors.slug }"
            required
            placeholder="e.g. sahel-drought-relief"
            :disabled="isCreatingOrg"
          />
          <FormFieldError :error="orgFieldErrors.slug" />
          <span v-if="!orgFieldErrors.slug" class="block text-xs text-dimmed mt-1.5">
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
            {{ isCreatingOrg ? "Creating..." : "Create Organization" }}
          </button>
        </div>
      </form>
    </ModalDialog>
  </header>
</template>
