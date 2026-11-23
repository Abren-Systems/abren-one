import { describe, it, expect, beforeEach } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { useTenantStore } from "@/stores/tenant";
import { usePermissions } from "./usePermissions";
import type { TenantRole } from "./usePermissions";

function setupWithRole(role: TenantRole) {
  const store = useTenantStore();
  store.organizations = [
    {
      organization_id: "org-1",
      name: "Test Org",
      slug: "test-org",
      role,
      status: "active",
      is_active: true,
    },
  ];
  store.selectOrganization("org-1");
}

describe("usePermissions", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });

  // ── Role convenience flags ──────────────────────────────────────────────

  it("returns null role and all flags false when no org is selected", () => {
    const { role, isOwner, isAdmin, isStaff, isMember } = usePermissions();
    expect(role.value).toBeNull();
    expect(isOwner.value).toBe(false);
    expect(isAdmin.value).toBe(false);
    expect(isStaff.value).toBe(false);
    expect(isMember.value).toBe(false);
  });

  it("sets correct flags for owner role", () => {
    setupWithRole("owner");
    const { role, isOwner, isAdmin, isStaff, isMember } = usePermissions();
    expect(role.value).toBe("owner");
    expect(isOwner.value).toBe(true);
    expect(isAdmin.value).toBe(true);
    expect(isStaff.value).toBe(true);
    expect(isMember.value).toBe(true);
  });

  it("sets correct flags for admin role", () => {
    setupWithRole("admin");
    const { isOwner, isAdmin, isStaff, isMember } = usePermissions();
    expect(isOwner.value).toBe(false);
    expect(isAdmin.value).toBe(true);
    expect(isStaff.value).toBe(true);
    expect(isMember.value).toBe(true);
  });

  it("sets correct flags for staff role", () => {
    setupWithRole("staff");
    const { isOwner, isAdmin, isStaff, isMember } = usePermissions();
    expect(isOwner.value).toBe(false);
    expect(isAdmin.value).toBe(false);
    expect(isStaff.value).toBe(true);
    expect(isMember.value).toBe(true);
  });

  it("sets correct flags for member role", () => {
    setupWithRole("member");
    const { isOwner, isAdmin, isStaff, isMember } = usePermissions();
    expect(isOwner.value).toBe(false);
    expect(isAdmin.value).toBe(false);
    expect(isStaff.value).toBe(false);
    expect(isMember.value).toBe(true);
  });

  // ── can() checks ───────────────────────────────────────────────────────

  it("owner can do everything", () => {
    setupWithRole("owner");
    const { can } = usePermissions();
    expect(can("org:manage_settings")).toBe(true);
    expect(can("org:manage_members")).toBe(true);
    expect(can("org:create_branch")).toBe(true);
    expect(can("procurement:approve_requisition")).toBe(true);
    expect(can("finance:create_journal_entry")).toBe(true);
    expect(can("inventory:stock_movement")).toBe(true);
  });

  it("admin can approve but not manage org settings", () => {
    setupWithRole("admin");
    const { can } = usePermissions();
    expect(can("org:manage_settings")).toBe(false);
    expect(can("org:manage_members")).toBe(false);
    expect(can("org:create_branch")).toBe(true);
    expect(can("procurement:approve_requisition")).toBe(true);
    expect(can("finance:create_account")).toBe(true);
    expect(can("finance:reverse_entry")).toBe(true);
  });

  it("staff can create but not approve", () => {
    setupWithRole("staff");
    const { can } = usePermissions();
    expect(can("procurement:create_requisition")).toBe(true);
    expect(can("procurement:approve_requisition")).toBe(false);
    expect(can("finance:create_journal_entry")).toBe(true);
    expect(can("finance:create_account")).toBe(false);
    expect(can("beneficiaries:register")).toBe(true);
    expect(can("inventory:create_item")).toBe(true);
    expect(can("inventory:create_warehouse")).toBe(false);
  });

  it("member (read-only) cannot perform any write action", () => {
    setupWithRole("member");
    const { can } = usePermissions();
    expect(can("org:manage_settings")).toBe(false);
    expect(can("org:create_branch")).toBe(false);
    expect(can("programs:create")).toBe(false);
    expect(can("beneficiaries:register")).toBe(false);
    expect(can("fundraising:create_donor")).toBe(false);
    expect(can("finance:create_journal_entry")).toBe(false);
    expect(can("procurement:create_requisition")).toBe(false);
    expect(can("inventory:stock_movement")).toBe(false);
  });

  it("denies all actions when no org is selected", () => {
    const { can } = usePermissions();
    expect(can("org:manage_settings")).toBe(false);
    expect(can("programs:create")).toBe(false);
    expect(can("inventory:stock_movement")).toBe(false);
  });

  // ── canRef() reactive wrapper ──────────────────────────────────────────

  it("canRef returns a reactive computed that updates on role change", () => {
    setupWithRole("member");
    const { canRef } = usePermissions();
    const canCreate = canRef("programs:create");
    expect(canCreate.value).toBe(false);

    // Simulate role upgrade by switching to a different org
    const store = useTenantStore();
    store.organizations = [
      {
        organization_id: "org-2",
        name: "Upgraded Org",
        slug: "upgraded-org",
        role: "staff",
        status: "active",
        is_active: true,
      },
    ];
    store.selectOrganization("org-2");
    expect(canCreate.value).toBe(true);
  });

  it("permits actions in isolated environments when Pinia is inactive", () => {
    setActivePinia(undefined as any);
    const { can, isOwner, isAdmin, isStaff, isMember } = usePermissions();
    expect(isOwner.value).toBe(true);
    expect(isAdmin.value).toBe(true);
    expect(isStaff.value).toBe(true);
    expect(isMember.value).toBe(true);
    expect(can("org:manage_settings")).toBe(true);
    expect(can("procurement:approve_requisition")).toBe(true);
  });
});
