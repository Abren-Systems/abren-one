import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";

const OrganizationsView = () => import("@/views/OrganizationsView.vue");
const ProgramsView = () => import("@/views/ProgramsView.vue");
const FundraisingView = () => import("@/views/FundraisingView.vue");
const BeneficiariesView = () => import("@/views/BeneficiariesView.vue");
const FinanceView = () => import("@/views/FinanceView.vue");
const ProcurementView = () => import("@/views/ProcurementView.vue");
const InventoryView = () => import("@/views/InventoryView.vue");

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
      meta: { requiresAuth: true },
    },

    // Programs
    {
      path: "/programs",
      name: "programs",
      component: ProgramsView,
      props: { section: "programs" },
      meta: { requiresAuth: true },
    },
    {
      path: "/programs/projects",
      name: "programs-projects",
      component: ProgramsView,
      props: { section: "projects" },
      meta: { requiresAuth: true },
    },
    {
      path: "/programs/activities",
      name: "programs-activities",
      component: ProgramsView,
      props: { section: "activities" },
      meta: { requiresAuth: true },
    },

    // Beneficiaries
    {
      path: "/beneficiaries",
      name: "beneficiaries",
      component: BeneficiariesView,
      props: { section: "beneficiaries" },
      meta: { requiresAuth: true },
    },
    {
      path: "/beneficiaries/deliveries",
      name: "beneficiaries-deliveries",
      component: BeneficiariesView,
      props: { section: "deliveries" },
      meta: { requiresAuth: true },
    },

    // Fundraising
    {
      path: "/fundraising",
      name: "fundraising",
      component: FundraisingView,
      props: { section: "donors" },
      meta: { requiresAuth: true },
    },
    {
      path: "/fundraising/grants",
      name: "fundraising-grants",
      component: FundraisingView,
      props: { section: "grants" },
      meta: { requiresAuth: true },
    },
    {
      path: "/fundraising/donations",
      name: "fundraising-donations",
      component: FundraisingView,
      props: { section: "donations" },
      meta: { requiresAuth: true },
    },

    // Finance
    {
      path: "/finance",
      name: "finance",
      component: FinanceView,
      props: { section: "accounts" },
      meta: { requiresAuth: true },
    },
    {
      path: "/finance/journal",
      name: "finance-journal",
      component: FinanceView,
      props: { section: "entries" },
      meta: { requiresAuth: true },
    },
    {
      path: "/finance/trial-balance",
      name: "finance-trial-balance",
      component: FinanceView,
      props: { section: "trial_balance" },
      meta: { requiresAuth: true },
    },

    // Procurement
    {
      path: "/procurement",
      name: "procurement",
      component: ProcurementView,
      props: { section: "requisitions" },
      meta: { requiresAuth: true },
    },
    {
      path: "/procurement/orders",
      name: "procurement-orders",
      component: ProcurementView,
      props: { section: "orders" },
      meta: { requiresAuth: true },
    },
    {
      path: "/procurement/receipts",
      name: "procurement-receipts",
      component: ProcurementView,
      props: { section: "receipts" },
      meta: { requiresAuth: true },
    },
    {
      path: "/procurement/vendors",
      name: "procurement-vendors",
      component: ProcurementView,
      props: { section: "vendors" },
      meta: { requiresAuth: true },
    },

    // Inventory
    {
      path: "/inventory",
      name: "inventory",
      component: InventoryView,
      props: { section: "balances" },
      meta: { requiresAuth: true },
    },
    {
      path: "/inventory/movements",
      name: "inventory-movements",
      component: InventoryView,
      props: { section: "movements" },
      meta: { requiresAuth: true },
    },
    {
      path: "/inventory/items",
      name: "inventory-items",
      component: InventoryView,
      props: { section: "items" },
      meta: { requiresAuth: true },
    },
    {
      path: "/inventory/warehouses",
      name: "inventory-warehouses",
      component: InventoryView,
      props: { section: "warehouses" },
      meta: { requiresAuth: true },
    },

    // Organization
    {
      path: "/organizations",
      name: "organizations",
      component: OrganizationsView,
      props: { section: "branches" },
      meta: { requiresAuth: true },
    },
    {
      path: "/organizations/departments",
      name: "organizations-departments",
      component: OrganizationsView,
      props: { section: "departments" },
      meta: { requiresAuth: true },
    },
    {
      path: "/organizations/members",
      name: "organizations-members",
      component: OrganizationsView,
      props: { section: "members" },
      meta: { requiresAuth: true },
    },
  ],
});

router.beforeEach(async (to, _from, next) => {
  const authStore = useAuthStore();
  const tenantStore = useTenantStore();

  // If user state is not loaded yet, fetch profile
  if (authStore.user === null && !authStore.isLoading) {
    await authStore.fetchCurrentUser();
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    next({ name: "login" });
    return;
  }

  if (to.meta.requiresGuest && authStore.isAuthenticated) {
    next({ name: "dashboard" });
    return;
  }

  // Load organizations if user is authenticated and none loaded
  if (authStore.isAuthenticated && tenantStore.organizations.length === 0) {
    await tenantStore.loadOrganizations();
  }

  next();
});

export default router;
