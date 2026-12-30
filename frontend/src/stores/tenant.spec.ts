import { describe, it, expect, beforeEach, vi } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { useTenantStore } from "./tenant";
import { api, getActiveOrganizationId } from "@/api/client";
import type { UserOrganization } from "@/types/organization";

const SAMPLE_ORGS: UserOrganization[] = [
  {
    organization_id: "org-1",
    name: "First Org",
    slug: "first-org",
    role: "owner",
    status: "active",
    is_active: true,
    base_currency: "ETB",
  },
  {
    organization_id: "org-2",
    name: "Second Org",
    slug: "second-org",
    role: "member",
    status: "active",
    is_active: true,
    base_currency: "ETB",
  },
];

describe("Tenant Store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("selects an organization and syncs with API client and localStorage", () => {
    const store = useTenantStore();
    expect(store.currentOrganizationId).toBeNull();
    expect(store.currentOrganization).toBeNull();

    store.selectOrganization("org-999");
    expect(store.currentOrganizationId).toBe("org-999");
    expect(getActiveOrganizationId()).toBe("org-999");
    expect(localStorage.getItem("abren_active_org_id")).toBe("org-999");

    store.selectOrganization(null);
    expect(store.currentOrganizationId).toBeNull();
    expect(getActiveOrganizationId()).toBeNull();
    expect(localStorage.getItem("abren_active_org_id")).toBeNull();
  });

  it("computes currentOrganization from organizations list", () => {
    const store = useTenantStore();
    store.organizations = [
      {
        organization_id: "org-1",
        name: "First Org",
        slug: "first-org",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
      {
        organization_id: "org-2",
        name: "Second Org",
        slug: "second-org",
        role: "member",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];

    store.selectOrganization("org-2");
    expect(store.currentOrganization).toBeDefined();
    expect(store.currentOrganization?.name).toBe("Second Org");
    expect(store.currentOrganization?.role).toBe("member");
  });

  it("loads organizations, preserves valid stored org, falls back to first, or clears when empty", async () => {
    const getSpy = vi.spyOn(api, "get").mockResolvedValue({
      count: 2,
      limit: 500,
      offset: 0,
      results: SAMPLE_ORGS,
    });

    localStorage.setItem("abren_active_org_id", "org-2");
    const store = useTenantStore();
    await store.loadOrganizations();
    expect(getSpy).toHaveBeenCalledWith("/api/v1/organizations/?limit=500");
    expect(store.currentOrganizationId).toBe("org-2");

    // Stale stored org falls back to first available org
    store.selectOrganization("org-stale");
    await store.loadOrganizations();
    expect(store.currentOrganizationId).toBe("org-1");

    // Empty org list clears active selection
    getSpy.mockResolvedValueOnce({ count: 0, limit: 500, offset: 0, results: [] });
    await store.loadOrganizations();
    expect(store.currentOrganizationId).toBeNull();
    expect(localStorage.getItem("abren_active_org_id")).toBeNull();
  });

  it("records error when loadOrganizations fails and selects provisioned organization", async () => {
    const getSpy = vi.spyOn(api, "get").mockRejectedValueOnce(new Error("Server unreachable"));
    const store = useTenantStore();
    await store.loadOrganizations();
    expect(store.error).toBe("Server unreachable");
    expect(store.isLoading).toBe(false);

    const postSpy = vi.spyOn(api, "post").mockResolvedValueOnce({
      organization_id: "org-2",
      slug: "second-org",
    });
    getSpy.mockResolvedValueOnce({ count: 2, limit: 500, offset: 0, results: SAMPLE_ORGS });

    const createdId = await store.provisionOrganization("Second Org", "second-org");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/organizations/", {
      name: "Second Org",
      slug: "second-org",
    });
    expect(createdId).toBe("org-2");
    expect(store.currentOrganizationId).toBe("org-2");
  });
});
