<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import {
  Target,
  HeartHandshake,
  Building2,
  Coins,
  ShoppingBag,
  Boxes,
  ArrowRight,
  Receipt,
  AlertCircle,
} from "lucide-vue-next";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { fundraisingApi } from "@/api/modules/fundraising";
import { procurementApi } from "@/api/modules/procurement";
import { inventoryApi } from "@/api/modules/inventory";
import SkeletonLoader from "@/components/common/SkeletonLoader.vue";

const tenantStore = useTenantStore();

const programsCount = ref<number | null>(null);
const beneficiariesCount = ref<number | null>(null);
const donorsCount = ref<number | null>(null);
const grantsCount = ref<number | null>(null);
const requisitionsCount = ref<number | null>(null);
const itemsCount = ref<number | null>(null);
const isLoading = ref(false);

async function loadDashboardData() {
  if (!tenantStore.currentOrganizationId) return;
  isLoading.value = true;
  try {
    const [progs, bens, donors, grants, reqs, items] = await Promise.all([
      programsApi.getPrograms().catch(() => []),
      beneficiariesApi.getBeneficiaries().catch(() => []),
      fundraisingApi.getDonors().catch(() => []),
      fundraisingApi.getGrants().catch(() => []),
      procurementApi.getRequisitions().catch(() => []),
      inventoryApi.getItems().catch(() => []),
    ]);

    programsCount.value = progs.length;
    beneficiariesCount.value = bens.length;
    donorsCount.value = donors.length;
    grantsCount.value = grants.length;
    requisitionsCount.value = reqs.length;
    itemsCount.value = items.length;
  } finally {
    isLoading.value = false;
  }
}

watch(
  () => tenantStore.currentOrganizationId,
  () => {
    loadDashboardData();
  }
);

onMounted(() => {
  loadDashboardData();
});
</script>

<template>
  <div class="dashboard-page">
    <!-- Page Header Banner -->
    <div class="page-header">
      <div class="header-content">
        <h1 class="page-title">Operations Overview</h1>
        <p class="page-subtitle" v-if="tenantStore.currentOrganization">
          Active tenant: <strong>{{ tenantStore.currentOrganization.name }}</strong> ({{ tenantStore.currentOrganization.role }})
        </p>
      </div>
      <div class="header-status-badge" v-if="tenantStore.currentOrganizationId">
        <span class="status-dot"></span>
        <span>Tenant Active</span>
      </div>
    </div>

    <!-- Empty Tenant Banner -->
    <div v-if="!tenantStore.currentOrganizationId" class="empty-banner card">
      <div class="empty-icon-box">
        <AlertCircle :size="32" />
      </div>
      <h2>No Organization Selected</h2>
      <p>Please select or provision an organization to access operational records.</p>
    </div>

    <div v-else class="dashboard-body">
      <!-- Loading Skeleton -->
      <div v-if="isLoading && programsCount === null" class="card">
        <SkeletonLoader :rows="3" :header="true" header-width="250px" />
      </div>

      <!-- Executive Metric Cards -->
      <div v-else class="metrics-grid">
        <!-- Programs -->
        <div class="card metric-card">
          <div class="metric-top">
            <div class="metric-icon-box icon-indigo">
              <Target :size="20" />
            </div>
            <span class="metric-badge">Programs</span>
          </div>
          <div class="metric-info">
            <span class="metric-val">{{ programsCount ?? "–" }}</span>
            <span class="metric-label">Active Programs</span>
          </div>
        </div>

        <!-- Beneficiaries -->
        <div class="card metric-card">
          <div class="metric-top">
            <div class="metric-icon-box icon-emerald">
              <HeartHandshake :size="20" />
            </div>
            <span class="metric-badge">Registered</span>
          </div>
          <div class="metric-info">
            <span class="metric-val">{{ beneficiariesCount ?? "–" }}</span>
            <span class="metric-label">Beneficiaries</span>
          </div>
        </div>

        <!-- Donors -->
        <div class="card metric-card">
          <div class="metric-top">
            <div class="metric-icon-box icon-sky">
              <Building2 :size="20" />
            </div>
            <span class="metric-badge">Partners</span>
          </div>
          <div class="metric-info">
            <span class="metric-val">{{ donorsCount ?? "–" }}</span>
            <span class="metric-label">Registered Donors</span>
          </div>
        </div>

        <!-- Grants -->
        <div class="card metric-card">
          <div class="metric-top">
            <div class="metric-icon-box icon-amber">
              <Coins :size="20" />
            </div>
            <span class="metric-badge">Funding</span>
          </div>
          <div class="metric-info">
            <span class="metric-val">{{ grantsCount ?? "–" }}</span>
            <span class="metric-label">Active Grants</span>
          </div>
        </div>

        <!-- Procurement -->
        <div class="card metric-card">
          <div class="metric-top">
            <div class="metric-icon-box icon-violet">
              <ShoppingBag :size="20" />
            </div>
            <span class="metric-badge">Pipeline</span>
          </div>
          <div class="metric-info">
            <span class="metric-val">{{ requisitionsCount ?? "–" }}</span>
            <span class="metric-label">Procurement Requisitions</span>
          </div>
        </div>

        <!-- Inventory -->
        <div class="card metric-card">
          <div class="metric-top">
            <div class="metric-icon-box icon-teal">
              <Boxes :size="20" />
            </div>
            <span class="metric-badge">Catalog</span>
          </div>
          <div class="metric-info">
            <span class="metric-val">{{ itemsCount ?? "–" }}</span>
            <span class="metric-label">Tracked Inventory Items</span>
          </div>
        </div>
      </div>

      <!-- Quick Navigation Section -->
      <div class="quick-nav card">
        <div class="section-header">
          <div>
            <h3 class="section-title">Core Operating Capabilities</h3>
            <p class="section-subtitle">Direct access to multi-tenant operational modules</p>
          </div>
        </div>

        <div class="nav-tiles">
          <router-link to="/programs" class="tile">
            <div class="tile-header">
              <div class="tile-icon-box icon-indigo">
                <Target :size="18" />
              </div>
              <ArrowRight class="tile-arrow" :size="16" />
            </div>
            <span class="tile-title">Program Delivery</span>
            <span class="tile-desc">Manage strategic programs, projects, and discrete activities</span>
          </router-link>

          <router-link to="/beneficiaries" class="tile">
            <div class="tile-header">
              <div class="tile-icon-box icon-emerald">
                <HeartHandshake :size="18" />
              </div>
              <ArrowRight class="tile-arrow" :size="16" />
            </div>
            <span class="tile-title">Beneficiaries & Services</span>
            <span class="tile-desc">Profiles, vulnerability ratings, and discrete aid deliveries</span>
          </router-link>

          <router-link to="/fundraising" class="tile">
            <div class="tile-header">
              <div class="tile-icon-box icon-amber">
                <Coins :size="18" />
              </div>
              <ArrowRight class="tile-arrow" :size="16" />
            </div>
            <span class="tile-title">Fundraising & Grants</span>
            <span class="tile-desc">Institutional funding agreements and donations tracking</span>
          </router-link>

          <router-link to="/organizations" class="tile">
            <div class="tile-header">
              <div class="tile-icon-box icon-sky">
                <Building2 :size="18" />
              </div>
              <ArrowRight class="tile-arrow" :size="16" />
            </div>
            <span class="tile-title">Structure & Members</span>
            <span class="tile-desc">Branches, departments, and multi-tenant access control</span>
          </router-link>

          <router-link to="/finance" class="tile">
            <div class="tile-header">
              <div class="tile-icon-box icon-emerald">
                <Receipt :size="18" />
              </div>
              <ArrowRight class="tile-arrow" :size="16" />
            </div>
            <span class="tile-title">Finance & General Ledger</span>
            <span class="tile-desc">Chart of Accounts, balanced journal entries, and live trial balance</span>
          </router-link>

          <router-link to="/procurement" class="tile">
            <div class="tile-header">
              <div class="tile-icon-box icon-violet">
                <ShoppingBag :size="18" />
              </div>
              <ArrowRight class="tile-arrow" :size="16" />
            </div>
            <span class="tile-title">Procurement & Vendors</span>
            <span class="tile-desc">Purchase requisitions, vendor approvals, and purchase orders</span>
          </router-link>

          <router-link to="/inventory" class="tile">
            <div class="tile-header">
              <div class="tile-icon-box icon-teal">
                <Boxes :size="18" />
              </div>
              <ArrowRight class="tile-arrow" :size="16" />
            </div>
            <span class="tile-title">Inventory & Warehousing</span>
            <span class="tile-desc">Warehouses, stock receipts, issues, transfers, and ledger movements</span>
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--color-border);
}

.page-title {
  font-size: 1.625rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--color-text);
}

.page-subtitle {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  margin-top: 0.25rem;
}

.header-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.75rem;
  border-radius: var(--radius-full);
  background-color: var(--color-success-light);
  border: 1px solid var(--color-success-border);
  color: var(--color-success-text);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--color-success);
}

.dashboard-body {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
}

/* Empty Banner */
.empty-banner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 3.5rem 1.5rem;
  gap: 0.75rem;
}

.empty-icon-box {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background-color: var(--color-warning-light);
  color: var(--color-warning);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.5rem;
}

.empty-banner h2 {
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--color-text);
}

.empty-banner p {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

/* Metrics Grid */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.25rem;
}

.metric-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
}

.metric-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.metric-icon-box {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-indigo {
  background-color: #eef2ff;
  color: #4f46e5;
}
.icon-emerald {
  background-color: #ecfdf5;
  color: #059669;
}
.icon-sky {
  background-color: #f0f9ff;
  color: #0284c7;
}
.icon-amber {
  background-color: #fffbeb;
  color: #d97706;
}
.icon-violet {
  background-color: #f5f3ff;
  color: #7c3aed;
}
.icon-teal {
  background-color: #f0fdfa;
  color: #0d9488;
}

.metric-badge {
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-dim);
}

.metric-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.metric-val {
  font-size: 1.875rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.metric-label {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
  font-weight: 500;
}

/* Quick Navigation */
.quick-nav {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 1.5rem;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.section-title {
  font-size: 1.0625rem;
  font-weight: 600;
  color: var(--color-text);
  letter-spacing: -0.01em;
}

.section-subtitle {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
  margin-top: 0.125rem;
}

.nav-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1rem;
}

.tile {
  display: flex;
  flex-direction: column;
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  text-decoration: none;
  background-color: #ffffff;
  transition: all 0.18s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
}

.tile:hover {
  border-color: var(--color-primary-border);
  background-color: #fafbfc;
  box-shadow: var(--shadow-sm);
  transform: translateY(-2px);
  text-decoration: none;
}

.tile:hover .tile-arrow {
  color: var(--color-primary);
  transform: translateX(3px);
}

.tile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.875rem;
}

.tile-icon-box {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
}

.tile-arrow {
  color: var(--color-text-dim);
  transition: all 0.15s ease;
}

.tile-title {
  font-weight: 600;
  font-size: 0.9375rem;
  color: var(--color-text);
  margin-bottom: 0.35rem;
}

.tile-desc {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
  line-height: 1.4;
}
</style>
