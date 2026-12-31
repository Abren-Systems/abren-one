import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import router from "./index";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";

describe("Router navigation guards", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    const authStore = useAuthStore();
    vi.spyOn(authStore, "fetchCurrentUser").mockResolvedValue();
    await router.push("/login");
  });

  it("redirects unauthenticated users to login for protected routes", async () => {
    const authStore = useAuthStore();
    authStore.user = null;
    vi.spyOn(authStore, "fetchCurrentUser").mockResolvedValue();

    await router.push("/finance");
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("redirects authenticated users from guest-only routes like login to dashboard", async () => {
    const authStore = useAuthStore();
    authStore.user = {
      id: "u1",
      username: "yuma",
      email: "yuma@example.org",
      first_name: "Yuma",
      last_name: "Admin",
      is_staff: true,
      is_superuser: false,
    };

    const tenantStore = useTenantStore();
    vi.spyOn(tenantStore, "loadOrganizations").mockResolvedValue();

    await router.push("/programs");
    expect(router.currentRoute.value.name).toBe("programs");

    await router.push("/login");
    expect(router.currentRoute.value.name).toBe("dashboard");
  });

  it("allows authenticated users to navigate to protected register routes", async () => {
    const authStore = useAuthStore();
    authStore.user = {
      id: "u1",
      username: "yuma",
      email: "yuma@example.org",
      first_name: "Yuma",
      last_name: "Admin",
      is_staff: true,
      is_superuser: false,
    };

    const tenantStore = useTenantStore();
    vi.spyOn(tenantStore, "loadOrganizations").mockResolvedValue();

    await router.push("/programs");
    expect(router.currentRoute.value.name).toBe("programs");

    await router.push("/programs/projects");
    expect(router.currentRoute.value.name).toBe("programs-projects");

    await router.push("/programs/activities");
    expect(router.currentRoute.value.name).toBe("programs-activities");

    await router.push("/procurement");
    expect(router.currentRoute.value.name).toBe("procurement");

    await router.push("/programs/prog-123");
    expect(router.currentRoute.value.name).toBe("program-detail");
    expect(router.currentRoute.value.meta.activeNavPath).toBe("/programs");

    await router.push("/beneficiaries/ben-123");
    expect(router.currentRoute.value.name).toBe("beneficiary-detail");
    expect(router.currentRoute.value.meta.activeNavPath).toBe("/beneficiaries");

    await router.push("/fundraising/grants/grant-123");
    expect(router.currentRoute.value.name).toBe("grant-detail");
    expect(router.currentRoute.value.meta.activeNavPath).toBe("/fundraising/grants");

    await router.push("/procurement/orders/po-123");
    expect(router.currentRoute.value.name).toBe("purchase-order-detail");
    expect(router.currentRoute.value.meta.activeNavPath).toBe("/procurement/orders");

    await router.push("/finance/journal");
    expect(router.currentRoute.value.name).toBe("finance-journal");

    await router.push("/finance/journal/je-123");
    expect(router.currentRoute.value.name).toBe("journal-entry-detail");
    expect(router.currentRoute.value.meta.activeNavPath).toBe("/finance/journal");

    await router.push("/fundraising/donors/donor-123");
    expect(router.currentRoute.value.name).toBe("donor-detail");
    expect(router.currentRoute.value.meta.activeNavPath).toBe("/fundraising");

    await router.push("/does/not/exist");
    expect(router.currentRoute.value.name).toBe("not-found");
  });

  it("auto-loads current user and organizations when stores are unhydrated", async () => {
    const authStore = useAuthStore();
    const tenantStore = useTenantStore();
    authStore.user = null;

    const fetchSpy = vi.spyOn(authStore, "fetchCurrentUser").mockImplementation(async () => {
      authStore.user = {
        id: "u1",
        username: "yuma",
        email: "yuma@example.org",
        first_name: "Yuma",
        last_name: "Admin",
        is_staff: true,
        is_superuser: false,
      };
    });
    const loadOrgsSpy = vi.spyOn(tenantStore, "loadOrganizations").mockResolvedValue();

    await router.push("/organizations/members");
    expect(fetchSpy).toHaveBeenCalled();
    expect(loadOrgsSpy).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.name).toBe("organizations-members");
  });

  it("redirects unauthenticated users from unknown paths to login", async () => {
    const authStore = useAuthStore();
    authStore.user = null;
    vi.spyOn(authStore, "fetchCurrentUser").mockResolvedValue();

    await router.push("/does/not/exist");
    expect(router.currentRoute.value.name).toBe("login");
  });
});
