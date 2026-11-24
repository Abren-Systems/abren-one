<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { Shield, Lock } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";

const authStore = useAuthStore();
const toastStore = useToastStore();
const router = useRouter();

const username = ref("");
const password = ref("");
const errorMessage = ref("");
const usernameError = ref("");
const passwordError = ref("");

function validateForm(): boolean {
  usernameError.value = "";
  passwordError.value = "";
  let isValid = true;

  if (!username.value.trim()) {
    usernameError.value = "Username is required.";
    isValid = false;
  }

  if (!password.value) {
    passwordError.value = "Password is required.";
    isValid = false;
  }

  return isValid;
}

async function onSubmit() {
  errorMessage.value = "";
  if (!validateForm()) {
    return;
  }

  try {
    await authStore.login({
      username: username.value.trim(),
      password: password.value,
    });
    toastStore.success(`Signed in as ${authStore.user?.username || username.value.trim()}.`);
    router.push({ name: "dashboard" });
  } catch (err: any) {
    errorMessage.value = err?.data?.detail || err?.message || "Invalid credentials.";
  }
}
</script>

<template>
  <div class="login-wrapper">
    <div class="login-card">
      <div class="brand-header">
        <div class="logo-box">
          <Shield class="logo-svg" :size="28" />
        </div>
        <h1 class="brand-title">Abren One</h1>
        <p class="brand-subtitle">Nonprofit Operations & Humanitarian Platform</p>
      </div>

      <div v-if="errorMessage" class="error-banner" role="alert">
        {{ errorMessage }}
      </div>

      <form @submit.prevent="onSubmit" class="login-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="username">Username</label>
          <input
            id="username"
            v-model="username"
            type="text"
            :class="['form-input', { 'input-error': usernameError }]"
            autocomplete="username"
            autofocus
            placeholder="Enter your username"
            :aria-invalid="!!usernameError"
            aria-describedby="username-error"
            @input="usernameError = ''"
          />
          <span v-if="usernameError" id="username-error" class="field-error" role="alert">
            {{ usernameError }}
          </span>
        </div>

        <div class="form-group">
          <label class="form-label" for="password">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            :class="['form-input', { 'input-error': passwordError }]"
            autocomplete="current-password"
            placeholder="••••••••••••"
            :aria-invalid="!!passwordError"
            aria-describedby="password-error"
            @input="passwordError = ''"
          />
          <span v-if="passwordError" id="password-error" class="field-error" role="alert">
            {{ passwordError }}
          </span>
        </div>

        <button type="submit" class="btn btn-primary btn-lg login-btn" :disabled="authStore.isLoading">
          <Lock :size="16" />
          <span>{{ authStore.isLoading ? "Signing in..." : "Sign In to Operations" }}</span>
        </button>
      </form>

      <div class="login-footer">
        <span>Protected Multi-Tenant Boundary</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-wrapper {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 50% 30%, #f1f5f9 0%, #e2e8f0 100%);
  padding: 1.5rem;
}

.login-card {
  width: 100%;
  max-width: 420px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  padding: 2.5rem 2rem;
}

.brand-header {
  text-align: center;
  margin-bottom: 2rem;
}

.logo-box {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-lg);
  background: linear-gradient(135deg, #2563eb, #4f46e5);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  margin: 0 auto 1.25rem auto;
  box-shadow: 0 4px 10px 0 rgb(37 99 235 / 0.28);
}

.brand-title {
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--color-text);
  margin-bottom: 0.25rem;
}

.brand-subtitle {
  font-size: 0.84375rem;
  color: var(--color-text-muted);
}

.error-banner {
  background-color: var(--color-danger-light);
  border: 1px solid var(--color-danger-border);
  color: var(--color-danger-text);
  border-radius: var(--radius-md);
  padding: 0.75rem 1rem;
  font-size: 0.84375rem;
  margin-bottom: 1.5rem;
}

.login-form {
  display: flex;
  flex-direction: column;
}

.input-error {
  border-color: var(--color-danger) !important;
}

.field-error {
  display: block;
  font-size: 0.75rem;
  color: var(--color-danger);
  margin-top: 0.35rem;
}

.login-btn {
  width: 100%;
  margin-top: 0.5rem;
  font-weight: 600;
}

.login-footer {
  margin-top: 2rem;
  text-align: center;
  font-size: 0.75rem;
  color: var(--color-text-dim);
  letter-spacing: 0.02em;
}
</style>
