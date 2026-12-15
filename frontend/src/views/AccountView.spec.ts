import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import AccountView from "./AccountView.vue";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { api, ApiError } from "@/api/client";

describe("AccountView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  function seedSession() {
    const authStore = useAuthStore();
    authStore.user = {
      id: "u-1",
      username: "yuma",
      email: "yuma@abren.org",
      first_name: "Yuma",
      last_name: "Admin",
      is_staff: true,
      is_superuser: false,
    };
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");
    return { authStore };
  }

  it("updates profile details via PATCH /api/v1/auth/me/", async () => {
    const { authStore } = seedSession();
    const toastStore = useToastStore();

    const patchSpy = vi.spyOn(api, "patch").mockResolvedValue({
      id: "u-1",
      username: "yuma",
      email: "yuma.new@abren.org",
      first_name: "Yuma Updated",
      last_name: "Leader",
      is_staff: true,
      is_superuser: false,
    });

    const wrapper = mount(AccountView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await wrapper.find("input#profile-first-name").setValue("Yuma Updated");
    await wrapper.find("input#profile-last-name").setValue("Leader");
    await wrapper.find("input#profile-email").setValue("yuma.new@abren.org");
    await wrapper.find("form#profile-form").trigger("submit.prevent");
    await flushPromises();

    expect(patchSpy).toHaveBeenCalledWith("/api/v1/auth/me/", {
      first_name: "Yuma Updated",
      last_name: "Leader",
      email: "yuma.new@abren.org",
    });
    expect(authStore.user?.first_name).toBe("Yuma Updated");
    expect(toastStore.toasts.some((t) => t.message === "Profile updated successfully.")).toBe(true);
  });

  it("validates password confirmation locally and changes password via POST", async () => {
    seedSession();
    const postSpy = vi.spyOn(api, "post").mockResolvedValue({
      detail: "Password updated successfully.",
    });

    const wrapper = mount(AccountView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });

    await wrapper.find("input#current-password").setValue("OldPass123!");
    await wrapper.find("input#new-password").setValue("NewStrongPass456!");
    await wrapper.find("input#confirm-password").setValue("Mismatch456!");
    await wrapper.find("form#password-form").trigger("submit.prevent");

    expect(postSpy).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("New passwords do not match.");

    await wrapper.find("input#confirm-password").setValue("NewStrongPass456!");
    await wrapper.find("form#password-form").trigger("submit.prevent");
    await flushPromises();

    expect(postSpy).toHaveBeenCalledWith("/api/v1/auth/password/change/", {
      current_password: "OldPass123!",
      new_password: "NewStrongPass456!",
      confirm_password: "NewStrongPass456!",
    });
    expect((wrapper.find("input#current-password").element as HTMLInputElement).value).toBe("");
    expect((wrapper.find("input#new-password").element as HTMLInputElement).value).toBe("");
  });

  it("surfaces backend field errors when password change is rejected", async () => {
    seedSession();
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Validation failed.",
        details: [{ field: "current_password", message: "Current password is incorrect.", code: "invalid" }],
      })
    );

    const wrapper = mount(AccountView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await wrapper.find("input#current-password").setValue("WrongPass1!");
    await wrapper.find("input#new-password").setValue("NewStrongPass456!");
    await wrapper.find("input#confirm-password").setValue("NewStrongPass456!");
    await wrapper.find("form#password-form").trigger("submit.prevent");
    await flushPromises();

    expect(wrapper.text()).toContain("Current password is incorrect.");
  });
});
