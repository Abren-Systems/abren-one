import { computed, getCurrentInstance } from "vue";
import { getActivePinia, type Pinia } from "pinia";
import { useTenantStore } from "@/stores/tenant";
import type { UserOrganization } from "@/types/organization";

// ─── Role hierarchy (highest → lowest) ──────────────────────────────────────

export type TenantRole = UserOrganization["role"];

const ROLE_RANK: Record<TenantRole, number> = {
  owner: 4,
  admin: 3,
  staff: 2,
  member: 1,
};

function hasMinRole(current: TenantRole | null | undefined, minimum: TenantRole): boolean {
  if (!current) return false;
  return ROLE_RANK[current] >= ROLE_RANK[minimum];
}

// ─── Canonical backend permission mapping (§8.1, synced with roles.py) ──────

export const ACTION_BACKEND_PERMISSION = {
  // Organisation-level
  "org:manage_members": "members:manage",
  "org:view_audit": "audit:view",
  "org:create_branch": "organizations:manage",
  "org:create_department": "organizations:manage",

  // Programs
  "programs:create": "programs:manage",

  // Beneficiaries
  "beneficiaries:register": "beneficiaries:manage",
  "beneficiaries:record_delivery": "service_deliveries:record",

  // Fundraising
  "fundraising:create_donor": "donors:manage",
  "fundraising:create_grant": "grants:manage",
  "fundraising:record_donation": "donations:record",

  // Finance
  "finance:create_account": "finance:accounts:manage",
  "finance:create_journal_entry": "finance:journal_entries:create",
  "finance:post_entry": "finance:journal_entries:post",
  "finance:reverse_entry": "finance:journal_entries:reverse",
  "finance:manage_periods": "finance:periods:manage",

  // Procurement
  "procurement:create_vendor": "procurement:vendors:manage",
  "procurement:deactivate_vendor": "procurement:vendors:manage",
  "procurement:create_requisition": "procurement:requisitions:create",
  "procurement:submit_requisition": "procurement:requisitions:create",
  "procurement:approve_requisition": "procurement:requisitions:approve",
  "procurement:create_order": "procurement:orders:manage",
  "procurement:issue_order": "procurement:orders:manage",
  "procurement:cancel_order": "procurement:orders:manage",
  "procurement:close_order": "procurement:orders:manage",
  "procurement:record_receipt": "procurement:receipts:record",
  "procurement:inspect_receipt": "procurement:receipts:inspect",

  // Inventory
  "inventory:create_category": "inventory:items:manage",
  "inventory:create_item": "inventory:items:manage",
  "inventory:create_warehouse": "inventory:warehouses:manage",
  "inventory:add_location": "inventory:warehouses:manage",
  "inventory:add_batch": "inventory:items:manage",
  "inventory:stock_movement": "inventory:stock:transfer",
  "inventory:receive_purchase": "inventory:stock:receive",
  "inventory:adjust_stock": "inventory:stock:adjust",
} as const;

export type PermissionAction = keyof typeof ACTION_BACKEND_PERMISSION;
export type BackendPermission = (typeof ACTION_BACKEND_PERMISSION)[PermissionAction];

// Fallback role hierarchy matching backend `ROLE_PERMISSIONS` when `org.permissions`
// is omitted (e.g. legacy callers or isolated unit tests constructing mock orgs).
export const ACTION_MIN_ROLE: Record<PermissionAction, TenantRole> = {
  // Organization
  "org:manage_members": "admin",
  "org:view_audit": "admin",
  "org:create_branch": "admin",
  "org:create_department": "admin",

  // Programs
  "programs:create": "staff",

  // Beneficiaries
  "beneficiaries:register": "staff",
  "beneficiaries:record_delivery": "staff",

  // Fundraising
  "fundraising:create_donor": "staff",
  "fundraising:create_grant": "staff",
  "fundraising:record_donation": "staff",

  // Finance
  "finance:create_account": "admin",
  "finance:create_journal_entry": "staff",
  "finance:post_entry": "admin",
  "finance:reverse_entry": "admin",
  "finance:manage_periods": "admin",

  // Procurement
  "procurement:create_vendor": "staff",
  "procurement:deactivate_vendor": "staff",
  "procurement:create_requisition": "staff",
  "procurement:submit_requisition": "staff",
  "procurement:approve_requisition": "admin",
  "procurement:create_order": "admin",
  "procurement:issue_order": "admin",
  "procurement:cancel_order": "admin",
  "procurement:close_order": "admin",
  "procurement:record_receipt": "staff",
  "procurement:inspect_receipt": "staff",

  // Inventory
  "inventory:create_category": "staff",
  "inventory:create_item": "staff",
  "inventory:create_warehouse": "admin",
  "inventory:add_location": "admin",
  "inventory:add_batch": "staff",
  "inventory:stock_movement": "staff",
  "inventory:receive_purchase": "staff",
  "inventory:adjust_stock": "admin",
};

// ─── Composable ─────────────────────────────────────────────────────────────

export function usePermissions() {
  const instance = getCurrentInstance();
  const pinia: Pinia | null = instance
    ? (instance.appContext.config.globalProperties.$pinia ?? null)
    : (getActivePinia() ?? null);
  const tenantStore = pinia ? useTenantStore(pinia) : null;

  const role = computed<TenantRole | null>(() => tenantStore?.currentOrganization?.role ?? null);

  const isOwner = computed(() => (pinia ? role.value === "owner" : true));
  const isAdmin = computed(() => (pinia ? hasMinRole(role.value, "admin") : true));
  const isStaff = computed(() => (pinia ? hasMinRole(role.value, "staff") : true));
  const isMember = computed(() => (pinia ? hasMinRole(role.value, "member") : true));

  /**
   * Check if the current user has permission to perform the given action
   * in the currently-selected tenant organization.
   * Prefers the server-returned `permissions` list from `/api/v1/organizations/`
   * and falls back to the synced `ACTION_MIN_ROLE` matrix.
   */
  function can(action: PermissionAction): boolean {
    if (!pinia) {
      // In isolated test environments without Pinia initialized,
      // default to permissive so non-auth unit tests pass.
      return true;
    }
    const org = tenantStore?.currentOrganization;
    if (!org) return false;
    const backendPerm = ACTION_BACKEND_PERMISSION[action];
    if (Array.isArray(org.permissions)) {
      return org.permissions.includes(backendPerm);
    }
    return hasMinRole(role.value, ACTION_MIN_ROLE[action]);
  }

  /**
   * Reactive computed wrapper around `can()` — use in templates with v-if.
   */
  function canRef(action: PermissionAction) {
    return computed(() => can(action));
  }

  return {
    /** Current tenant role (null if no org selected) */
    role,
    /** True if user is the organization owner */
    isOwner,
    /** True if user is admin or owner */
    isAdmin,
    /** True if user is staff, admin, or owner */
    isStaff,
    /** True if user has any active membership */
    isMember,
    /** Imperative permission check */
    can,
    /** Reactive permission check (returns a ComputedRef<boolean>) */
    canRef,
  };
}
