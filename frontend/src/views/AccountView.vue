<script setup lang="ts">
import { ref, watch } from "vue";
import { KeyRound, UserCheck } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import PageShell from "@/components/common/PageShell.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";

const authStore = useAuthStore();
const tenantStore = useTenantStore();
const toastStore = useToastStore();

const firstName = ref("");
const lastName = ref("");
const email = ref("");
const isSavingProfile = ref(false);
const profileError = ref<string | null>(null);
const profileFieldErrors = ref<Record<string, string>>({});

const currentPassword = ref("");
const newPassword = ref("");
const confirmPassword = ref("");
const isUpdatingPassword = ref(false);
const passwordError = ref<string | null>(null);
const passwordFieldErrors = ref<Record<string, string>>({});

watch(
  () => authStore.user,
  (u) => {
    if (u) {
      firstName.value = u.first_name || "";
      lastName.value = u.last_name || "";
      email.value = u.email || "";
    }
  },
  { immediate: true }
);

async function handleSaveProfile() {
  profileError.value = null;
  profileFieldErrors.value = {};
  isSavingProfile.value = true;
  try {
    await authStore.updateProfile({
      first_name: firstName.value.trim(),
      last_name: lastName.value.trim(),
      email: email.value.trim(),
    });
    toastStore.success("Profile updated successfully.");
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update profile.");
    profileError.value = parsed.message;
    profileFieldErrors.value = parsed.fieldErrors;
  } finally {
    isSavingProfile.value = false;
  }
}

async function handleChangePassword() {
  passwordError.value = null;
  passwordFieldErrors.value = {};

  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = "New passwords do not match.";
    passwordFieldErrors.value = { confirm_password: "New passwords do not match." };
    return;
  }

  isUpdatingPassword.value = true;
  try {
    await authStore.changePassword({
      current_password: currentPassword.value,
      new_password: newPassword.value,
      confirm_password: confirmPassword.value,
    });
    currentPassword.value = "";
    newPassword.value = "";
    confirmPassword.value = "";
    toastStore.success("Password updated successfully.");
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update password.");
    passwordError.value = parsed.message;
    passwordFieldErrors.value = parsed.fieldErrors;
  } finally {
    isUpdatingPassword.value = false;
  }
}
</script>

<template>
  <PageShell
    title="Account Settings"
    subtitle="Manage your personal profile and session password."
  >
    <template #title-badges>
      <span
        v-if="authStore.user"
        class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-elevated border border-default text-xs font-mono text-toned"
      >
        @{{ authStore.user.username }}
      </span>
      <StatusBadge
        v-if="tenantStore.currentOrganization"
        :status="tenantStore.currentOrganization.role"
      />
    </template>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section class="card p-6 flex flex-col gap-5" aria-labelledby="profile-heading">
        <div class="flex items-center gap-2.5 border-b border-default pb-3">
          <UserCheck :size="18" class="text-primary shrink-0" aria-hidden="true" />
          <div>
            <h2 id="profile-heading" class="text-base font-semibold text-highlighted m-0">
              Profile Information
            </h2>
            <p class="text-xs text-muted m-0 mt-0.5">
              Update your display name and primary contact email.
            </p>
          </div>
        </div>

        <div
          v-if="profileError"
          class="bg-error-50 border border-error-200 text-error-800 rounded-md px-3.5 py-2.5 text-sm"
          role="alert"
        >
          {{ profileError }}
        </div>

        <form id="profile-form" class="flex flex-col gap-4" @submit.prevent="handleSaveProfile">
          <div class="form-group mb-0">
            <label class="form-label" for="profile-username">Username</label>
            <input
              id="profile-username"
              type="text"
              :value="authStore.user?.username || ''"
              disabled
              class="form-input bg-muted/60 text-muted cursor-not-allowed font-mono"
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="form-group mb-0">
              <label class="form-label" for="profile-first-name">First Name</label>
              <input
                id="profile-first-name"
                v-model="firstName"
                type="text"
                maxlength="150"
                class="form-input"
                :class="{ 'border-error!': profileFieldErrors.first_name }"
                :disabled="isSavingProfile"
              />
              <FormFieldError :error="profileFieldErrors.first_name" />
            </div>

            <div class="form-group mb-0">
              <label class="form-label" for="profile-last-name">Last Name</label>
              <input
                id="profile-last-name"
                v-model="lastName"
                type="text"
                maxlength="150"
                class="form-input"
                :class="{ 'border-error!': profileFieldErrors.last_name }"
                :disabled="isSavingProfile"
              />
              <FormFieldError :error="profileFieldErrors.last_name" />
            </div>
          </div>

          <div class="form-group mb-0">
            <label class="form-label" for="profile-email">Email Address *</label>
            <input
              id="profile-email"
              v-model="email"
              type="email"
              required
              class="form-input"
              :class="{ 'border-error!': profileFieldErrors.email }"
              :disabled="isSavingProfile"
            />
            <FormFieldError :error="profileFieldErrors.email" />
          </div>

          <div class="flex justify-end pt-2">
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="isSavingProfile || !email.trim()"
            >
              {{ isSavingProfile ? "Saving..." : "Save Profile" }}
            </button>
          </div>
        </form>
      </section>

      <section class="card p-6 flex flex-col gap-5" aria-labelledby="password-heading">
        <div class="flex items-center gap-2.5 border-b border-default pb-3">
          <KeyRound :size="18" class="text-primary shrink-0" aria-hidden="true" />
          <div>
            <h2 id="password-heading" class="text-base font-semibold text-highlighted m-0">
              Change Password
            </h2>
            <p class="text-xs text-muted m-0 mt-0.5">
              Choose a strong password to protect your account without ending this session.
            </p>
          </div>
        </div>

        <div
          v-if="passwordError"
          class="bg-error-50 border border-error-200 text-error-800 rounded-md px-3.5 py-2.5 text-sm"
          role="alert"
        >
          {{ passwordError }}
        </div>

        <form id="password-form" class="flex flex-col gap-4" @submit.prevent="handleChangePassword">
          <div class="form-group mb-0">
            <label class="form-label" for="current-password">Current Password *</label>
            <input
              id="current-password"
              v-model="currentPassword"
              type="password"
              autocomplete="current-password"
              required
              class="form-input"
              :class="{ 'border-error!': passwordFieldErrors.current_password }"
              :disabled="isUpdatingPassword"
            />
            <FormFieldError :error="passwordFieldErrors.current_password" />
          </div>

          <div class="form-group mb-0">
            <label class="form-label" for="new-password">New Password *</label>
            <input
              id="new-password"
              v-model="newPassword"
              type="password"
              autocomplete="new-password"
              required
              class="form-input"
              :class="{ 'border-error!': passwordFieldErrors.new_password }"
              :disabled="isUpdatingPassword"
            />
            <FormFieldError :error="passwordFieldErrors.new_password" />
          </div>

          <div class="form-group mb-0">
            <label class="form-label" for="confirm-password">Confirm New Password *</label>
            <input
              id="confirm-password"
              v-model="confirmPassword"
              type="password"
              autocomplete="new-password"
              required
              class="form-input"
              :class="{ 'border-error!': passwordFieldErrors.confirm_password }"
              :disabled="isUpdatingPassword"
            />
            <FormFieldError :error="passwordFieldErrors.confirm_password" />
          </div>

          <div class="flex justify-end pt-2">
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="isUpdatingPassword || !currentPassword || !newPassword || !confirmPassword"
            >
              {{ isUpdatingPassword ? "Updating..." : "Update Password" }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </PageShell>
</template>
