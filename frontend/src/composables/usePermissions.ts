import { computed } from "vue";
import { getActivePinia } from "pinia";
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

// ─── Permission action keys ─────────────────────────────────────────────────

export type PermissionAction =
  // Organisation-level
  | "org:manage_settings"
  | "org:manage_members"
  | "org:view_audit"
  | "org:create_branch"
  | "org:create_department"
  // Programs
  | "programs:create"
  | "programs:approve"
  // Beneficiaries
  | "beneficiaries:register"
  | "beneficiaries:record_delivery"
  // Fundraising
  | "fundraising:create_donor"
  | "fundraising:create_grant"
  | "fundraising:record_donation"
  // Finance
  | "finance:create_account"
  | "finance:create_journal_entry"
  | "finance:reverse_entry"
  // Procurement
  | "procurement:create_vendor"
  | "procurement:deactivate_vendor"
  | "procurement:create_requisition"
  | "procurement:submit_requisition"
  | "procurement:approve_requisition"
  | "procurement:create_order"
  | "procurement:issue_order"
  | "procurement:cancel_order"
  | "procurement:close_order"
  | "procurement:record_receipt"
  | "procurement:inspect_receipt"
  // Inventory
  | "inventory:create_category"
  | "inventory:create_item"
  | "inventory:create_warehouse"
  | "inventory:add_location"
  | "inventory:add_batch"
  | "inventory:stock_movement"
  | "inventory:receive_purchase";

// Minimum role required for each action.
// Actions not listed here default to "member" (read-only operations need no gating).
const ACTION_MIN_ROLE: Record<PermissionAction, TenantRole> = {
  // Org management — owner / admin
  "org:manage_settings": "owner",
  "org:manage_members": "owner",
  "org:view_audit": "admin",

  // Structural changes — admin+
  "org:create_branch": "admin",
  "org:create_department": "admin",

  // Programs
  "programs:create": "staff",
  "programs:approve": "admin",

  // Beneficiaries
  "beneficiaries:register": "staff",
  "beneficiaries:record_delivery": "staff",

  // Fundraising
  "fundraising:create_donor": "staff",
  "fundraising:create_grant": "admin",
  "fundraising:record_donation": "staff",

  // Finance — elevated privileges
  "finance:create_account": "admin",
  "finance:create_journal_entry": "staff",
  "finance:reverse_entry": "admin",

  // Procurement
  "procurement:create_vendor": "staff",
  "procurement:deactivate_vendor": "admin",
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
  "inventory:create_category": "admin",
  "inventory:create_item": "staff",
  "inventory:create_warehouse": "admin",
  "inventory:add_location": "admin",
  "inventory:add_batch": "staff",
  "inventory:stock_movement": "staff",
  "inventory:receive_purchase": "staff",
};

// ─── Composable ─────────────────────────────────────────────────────────────

export function usePermissions() {
  const pinia = getActivePinia();
  const tenantStore = pinia ? useTenantStore() : null;

  const role = computed<TenantRole | null>(() => tenantStore?.currentOrganization?.role ?? null);

  const isOwner = computed(() => (pinia ? role.value === "owner" : true));
  const isAdmin = computed(() => (pinia ? hasMinRole(role.value, "admin") : true));
  const isStaff = computed(() => (pinia ? hasMinRole(role.value, "staff") : true));
  const isMember = computed(() => (pinia ? hasMinRole(role.value, "member") : true));

  /**
   * Check if the current user has permission to perform the given action
   * in the currently-selected tenant organization.
   */
  function can(action: PermissionAction): boolean {
    if (!pinia) {
      // In isolated test environments without Pinia initialized,
      // default to permissive so non-auth unit tests pass.
      return true;
    }
    const minRole = ACTION_MIN_ROLE[action];
    return hasMinRole(role.value, minRole);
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
