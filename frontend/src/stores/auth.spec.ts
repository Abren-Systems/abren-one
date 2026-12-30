import { describe, it, expect, beforeEach, vi } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { useAuthStore } from "./auth";
import * as apiClient from "@/api/client";
import type { User } from "@/types/auth";

const SAMPLE_USER: User = {
  id: "u1",
  username: "yuma",
  email: "yuma@abren.org",
  first_name: "Yuma",
  last_name: "Admin",
  is_staff: true,
  is_superuser: false,
};

describe("Auth Store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("initializes CSRF token and fetches current user", async () => {
    const csrfSpy = vi.spyOn(apiClient, "ensureCsrfToken").mockResolvedValue("csrf-123");
    const getSpy = vi.spyOn(apiClient.api, "get").mockResolvedValue(SAMPLE_USER);

    const store = useAuthStore();
    await store.init();

    expect(csrfSpy).toHaveBeenCalledTimes(1);
    expect(getSpy).toHaveBeenCalledWith("/api/v1/auth/me/");
    expect(store.user).toEqual(SAMPLE_USER);
    expect(store.isAuthenticated).toBe(true);
    expect(store.error).toBeNull();
    expect(store.isLoading).toBe(false);
  });

  it("clears user when fetchCurrentUser fails", async () => {
    const store = useAuthStore();
    store.user = SAMPLE_USER;
    vi.spyOn(apiClient.api, "get").mockRejectedValue(new Error("401"));

    await store.fetchCurrentUser();

    expect(store.user).toBeNull();
    expect(store.isAuthenticated).toBe(false);
    expect(store.isLoading).toBe(false);
  });

  it("logs in successfully and captures both ApiError and generic login errors", async () => {
    const store = useAuthStore();
    const postSpy = vi.spyOn(apiClient.api, "post").mockResolvedValueOnce(SAMPLE_USER);

    await store.login({ username: "yuma", password: "secret" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/auth/login/", {
      username: "yuma",
      password: "secret",
    });
    expect(store.user).toEqual(SAMPLE_USER);
    expect(store.error).toBeNull();

    postSpy.mockRejectedValueOnce(new apiClient.ApiError(401, "Invalid credentials."));
    await expect(store.login({ username: "yuma", password: "bad" })).rejects.toThrow(
      "Invalid credentials."
    );
    expect(store.error).toBe("Invalid credentials.");

    postSpy.mockRejectedValueOnce(new TypeError("Network down"));
    await expect(store.login({ username: "yuma", password: "bad" })).rejects.toThrow(
      "Network down"
    );
    expect(store.error).toBe("An unexpected error occurred during login.");
  });

  it("updates profile, changes password, and clears user on logout even if API throws", async () => {
    const store = useAuthStore();
    store.user = SAMPLE_USER;

    const updatedUser: User = { ...SAMPLE_USER, first_name: "Updated" };
    const patchSpy = vi.spyOn(apiClient.api, "patch").mockResolvedValue(updatedUser);
    const result = await store.updateProfile({ first_name: "Updated" });
    expect(patchSpy).toHaveBeenCalledWith("/api/v1/auth/me/", { first_name: "Updated" });
    expect(result).toEqual(updatedUser);
    expect(store.user?.first_name).toBe("Updated");

    const postSpy = vi
      .spyOn(apiClient.api, "post")
      .mockResolvedValueOnce({ detail: "Password updated successfully." })
      .mockResolvedValueOnce({ detail: "Logged out" });

    const pwdRes = await store.changePassword({
      current_password: "old-password",
      new_password: "new-strong-password",
      confirm_password: "new-strong-password",
    });
    expect(pwdRes).toEqual({ detail: "Password updated successfully." });

    await store.logout();
    expect(store.user).toBeNull();
    expect(store.isAuthenticated).toBe(false);

    store.user = SAMPLE_USER;
    postSpy.mockRejectedValueOnce(new Error("Session expired"));
    await expect(store.logout()).rejects.toThrow("Session expired");
    expect(store.user).toBeNull();
    expect(store.isLoading).toBe(false);
  });
});
