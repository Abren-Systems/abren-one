import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/login",
      name: "login",
      component: () => import("@/views/LoginView.vue"),
      meta: { requiresGuest: true },
    },
    {
      path: "/",
      name: "dashboard",
      component: () => import("@/views/DashboardView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Overview" },
    },

    // Programs
    {
      path: "/programs",
      name: "programs",
      component: () => import("@/views/programs/ProgramsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Programs", modulePath: "/programs", registerLabel: "Programs" },
    },
    {
      path: "/programs/projects",
      name: "programs-projects",
      component: () => import("@/views/programs/ProjectsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Programs", modulePath: "/programs", registerLabel: "Projects" },
    },
    {
      path: "/programs/projects/:id",
      name: "project-detail",
      component: () => import("@/views/programs/ProjectDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Programs",
        modulePath: "/programs/projects",
        registerLabel: "Project Details",
        activeNavPath: "/programs/projects",
      },
    },
    {
      path: "/programs/activities",
      name: "programs-activities",
      component: () => import("@/views/programs/ProjectActivitiesView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Programs", modulePath: "/programs", registerLabel: "Activities" },
    },
    {
      path: "/programs/:id",
      name: "program-detail",
      component: () => import("@/views/programs/ProgramDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Programs",
        modulePath: "/programs",
        registerLabel: "Program Details",
        activeNavPath: "/programs",
      },
    },

    // Beneficiaries
    {
      path: "/beneficiaries",
      name: "beneficiaries",
      component: () => import("@/views/beneficiaries/BeneficiariesView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Beneficiaries", modulePath: "/beneficiaries", registerLabel: "Profiles" },
    },
    {
      path: "/beneficiaries/deliveries",
      name: "beneficiaries-deliveries",
      component: () => import("@/views/beneficiaries/DeliveriesView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Beneficiaries", modulePath: "/beneficiaries", registerLabel: "Deliveries" },
    },
    {
      path: "/beneficiaries/:id",
      name: "beneficiary-detail",
      component: () => import("@/views/beneficiaries/BeneficiaryDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Beneficiaries",
        modulePath: "/beneficiaries",
        registerLabel: "Profile Details",
        activeNavPath: "/beneficiaries",
      },
    },

    // Fundraising
    {
      path: "/fundraising",
      name: "fundraising",
      component: () => import("@/views/fundraising/DonorsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Fundraising", modulePath: "/fundraising", registerLabel: "Donors" },
    },
    {
      path: "/fundraising/donors/:id",
      name: "donor-detail",
      component: () => import("@/views/fundraising/DonorDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Fundraising",
        modulePath: "/fundraising",
        registerLabel: "Donor Profile",
        activeNavPath: "/fundraising",
      },
    },
    {
      path: "/fundraising/grants",
      name: "fundraising-grants",
      component: () => import("@/views/fundraising/GrantsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Fundraising", modulePath: "/fundraising", registerLabel: "Grants" },
    },
    {
      path: "/fundraising/grants/:id",
      name: "grant-detail",
      component: () => import("@/views/fundraising/GrantDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Fundraising",
        modulePath: "/fundraising/grants",
        registerLabel: "Grant Details",
        activeNavPath: "/fundraising/grants",
      },
    },
    {
      path: "/fundraising/donations",
      name: "fundraising-donations",
      component: () => import("@/views/fundraising/DonationsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Fundraising", modulePath: "/fundraising", registerLabel: "Donations" },
    },

    // Finance
    {
      path: "/finance",
      name: "finance",
      component: () => import("@/views/finance/GLAccountsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Finance", modulePath: "/finance", registerLabel: "Accounts" },
    },
    {
      path: "/finance/journal",
      name: "finance-journal",
      component: () => import("@/views/finance/JournalEntriesView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Finance", modulePath: "/finance", registerLabel: "Journal" },
    },
    {
      path: "/finance/journal/:id",
      name: "journal-entry-detail",
      component: () => import("@/views/finance/JournalEntryDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Finance",
        modulePath: "/finance/journal",
        registerLabel: "Journal Entry",
        activeNavPath: "/finance/journal",
      },
    },
    {
      path: "/finance/trial-balance",
      name: "finance-trial-balance",
      component: () => import("@/views/finance/TrialBalanceView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Finance", modulePath: "/finance", registerLabel: "Trial Balance" },
    },
    {
      path: "/finance/fiscal-periods",
      name: "finance-fiscal-periods",
      component: () => import("@/views/finance/FiscalPeriodsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Finance", modulePath: "/finance", registerLabel: "Fiscal Periods" },
    },

    // Procurement
    {
      path: "/procurement",
      name: "procurement",
      component: () => import("@/views/procurement/RequisitionsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Procurement", modulePath: "/procurement", registerLabel: "Requisitions" },
    },
    {
      path: "/procurement/requisitions/:id",
      name: "requisition-detail",
      component: () => import("@/views/procurement/RequisitionDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Procurement",
        modulePath: "/procurement",
        registerLabel: "Requisition Details",
        activeNavPath: "/procurement",
      },
    },
    {
      path: "/procurement/orders",
      name: "procurement-orders",
      component: () => import("@/views/procurement/OrdersView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Procurement", modulePath: "/procurement", registerLabel: "Orders" },
    },
    {
      path: "/procurement/orders/:id",
      name: "purchase-order-detail",
      component: () => import("@/views/procurement/PurchaseOrderDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Procurement",
        modulePath: "/procurement/orders",
        registerLabel: "Order Details",
        activeNavPath: "/procurement/orders",
      },
    },
    {
      path: "/procurement/receipts",
      name: "procurement-receipts",
      component: () => import("@/views/procurement/ReceiptsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Procurement", modulePath: "/procurement", registerLabel: "Receipts" },
    },
    {
      path: "/procurement/vendors",
      name: "procurement-vendors",
      component: () => import("@/views/procurement/VendorsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Procurement", modulePath: "/procurement", registerLabel: "Vendors" },
    },
    {
      path: "/procurement/vendors/:id",
      name: "vendor-detail",
      component: () => import("@/views/procurement/VendorDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Procurement",
        modulePath: "/procurement/vendors",
        registerLabel: "Vendor Details",
        activeNavPath: "/procurement/vendors",
      },
    },

    // Inventory
    {
      path: "/inventory",
      name: "inventory",
      component: () => import("@/views/inventory/BalancesView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Inventory", modulePath: "/inventory", registerLabel: "Balances" },
    },
    {
      path: "/inventory/movements",
      name: "inventory-movements",
      component: () => import("@/views/inventory/MovementsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Inventory", modulePath: "/inventory", registerLabel: "Movements" },
    },
    {
      path: "/inventory/items",
      name: "inventory-items",
      component: () => import("@/views/inventory/ItemsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Inventory", modulePath: "/inventory", registerLabel: "Items" },
    },
    {
      path: "/inventory/items/:id",
      name: "item-detail",
      component: () => import("@/views/inventory/ItemDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Inventory",
        modulePath: "/inventory/items",
        registerLabel: "Item Details",
        activeNavPath: "/inventory/items",
      },
    },
    {
      path: "/inventory/warehouses",
      name: "inventory-warehouses",
      component: () => import("@/views/inventory/WarehousesView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Inventory", modulePath: "/inventory", registerLabel: "Warehouses" },
    },
    {
      path: "/inventory/warehouses/:id",
      name: "warehouse-detail",
      component: () => import("@/views/inventory/WarehouseDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Inventory",
        modulePath: "/inventory/warehouses",
        registerLabel: "Warehouse Details",
        activeNavPath: "/inventory/warehouses",
      },
    },

    // Organization
    {
      path: "/organizations",
      name: "organizations",
      component: () => import("@/views/organizations/BranchesView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Organization", modulePath: "/organizations", registerLabel: "Branches" },
    },
    {
      path: "/organizations/departments",
      name: "organizations-departments",
      component: () => import("@/views/organizations/DepartmentsView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Organization", modulePath: "/organizations", registerLabel: "Departments" },
    },
    {
      path: "/organizations/departments/:id",
      name: "department-detail",
      component: () => import("@/views/organizations/DepartmentDetailView.vue"),
      meta: {
        requiresAuth: true,
        moduleLabel: "Organization",
        modulePath: "/organizations/departments",
        registerLabel: "Department Details",
        activeNavPath: "/organizations/departments",
      },
    },
    {
      path: "/organizations/members",
      name: "organizations-members",
      component: () => import("@/views/organizations/MembersView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Organization", modulePath: "/organizations", registerLabel: "Members" },
    },
    {
      path: "/organizations/audit",
      name: "organizations-audit",
      component: () => import("@/views/organizations/AuditView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Organization", modulePath: "/organizations", registerLabel: "Audit Log" },
    },
    {
      path: "/account",
      name: "account",
      component: () => import("@/views/AccountView.vue"),
      meta: { requiresAuth: true, moduleLabel: "Account", registerLabel: "Profile & Security" },
    },
    {
      path: "/:pathMatch(.*)*",
      name: "not-found",
      component: () => import("@/views/NotFoundView.vue"),
      meta: { requiresAuth: true },
    },
  ],
});

router.beforeEach(async (to) => {
  const authStore = useAuthStore();
  const tenantStore = useTenantStore();

  // If user state is not loaded yet, fetch profile
  if (authStore.user === null && !authStore.isLoading) {
    await authStore.fetchCurrentUser();
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: "login" };
  }

  if (to.meta.requiresGuest && authStore.isAuthenticated) {
    return { name: "dashboard" };
  }

  // Load organizations if user is authenticated and none loaded
  if (authStore.isAuthenticated && tenantStore.organizations.length === 0) {
    await tenantStore.loadOrganizations();
  }

  return undefined;
});

export default router;
