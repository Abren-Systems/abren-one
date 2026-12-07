<script setup lang="ts">
import { computed, onMounted, ref, watch, type Component } from "vue";
import {
  Target,
  HeartHandshake,
  Building2,
  Coins,
  ShoppingBag,
  Boxes,
  ArrowUpRight,
  Receipt,
  AlertCircle,
  AlertTriangle,
  ClipboardCheck,
  Clock,
  PackageCheck,
} from "lucide-vue-next";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { fundraisingApi } from "@/api/modules/fundraising";
import { procurementApi } from "@/api/modules/procurement";
import { inventoryApi } from "@/api/modules/inventory";
import { emptyPage } from "@/types/api";
import SkeletonLoader from "@/components/common/SkeletonLoader.vue";

const tenantStore = useTenantStore();

const programsCount = ref<number | null>(null);
const beneficiariesCount = ref<number | null>(null);
const donorsCount = ref<number | null>(null);
const grantsCount = ref<number | null>(null);
const requisitionsCount = ref<number | null>(null);
const itemsCount = ref<number | null>(null);
const pendingApprovalsCount = ref(0);
const pendingInspectionsCount = ref(0);
const lowStockAlertsCount = ref(0);
const expiringBatchesCount = ref(0);
const isLoading = ref(false);

interface AttentionItem {
  to: string;
  label: string;
  count: number;
  icon: Component;
  toneClass: string;
}

const attentionItems = computed<AttentionItem[]>(() => {
  const list: AttentionItem[] = [];
  if (pendingApprovalsCount.value > 0) {
    list.push({
      to: "/procurement?status=submitted",
      label: "Requisitions awaiting approval",
      count: pendingApprovalsCount.value,
      icon: ClipboardCheck,
      toneClass: "bg-warning-50 text-warning-700 border-warning-200",
    });
  }
  if (pendingInspectionsCount.value > 0) {
    list.push({
      to: "/procurement/receipts?status=pending_inspection",
      label: "Receipts awaiting inspection",
      count: pendingInspectionsCount.value,
      icon: PackageCheck,
      toneClass: "bg-info-50 text-info-700 border-info-200",
    });
  }
  if (lowStockAlertsCount.value > 0) {
    list.push({
      to: "/inventory?low_stock=1",
      label: "Items below reorder threshold",
      count: lowStockAlertsCount.value,
      icon: AlertTriangle,
      toneClass: "bg-error-50 text-error-700 border-error-200",
    });
  }
  if (expiringBatchesCount.value > 0) {
    list.push({
      to: "/inventory",
      label: "Batches expiring soon",
      count: expiringBatchesCount.value,
      icon: Clock,
      toneClass: "bg-warning-50 text-warning-700 border-warning-200",
    });
  }
  return list;
});

interface KpiItem {
  to: string;
  label: string;
  caption: string;
  tag: string;
  value: number | null;
  icon: Component;
  toneClass: string;
}

const kpis = computed<KpiItem[]>(() => [
  {
    to: "/programs",
    label: "Active Programs",
    caption: "Strategic program portfolios",
    tag: "Programs",
    value: programsCount.value,
    icon: Target,
    toneClass: "bg-secondary-50 text-secondary-600",
  },
  {
    to: "/beneficiaries",
    label: "Beneficiaries",
    caption: "Registered recipient profiles",
    tag: "Profiles",
    value: beneficiariesCount.value,
    icon: HeartHandshake,
    toneClass: "bg-success-50 text-success-600",
  },
  {
    to: "/fundraising",
    label: "Registered Donors",
    caption: "Institutional & individual partners",
    tag: "Partners",
    value: donorsCount.value,
    icon: Building2,
    toneClass: "bg-info-50 text-info-600",
  },
  {
    to: "/fundraising/grants",
    label: "Active Grants",
    caption: "Tracked funding commitments",
    tag: "Funding",
    value: grantsCount.value,
    icon: Coins,
    toneClass: "bg-warning-50 text-warning-600",
  },
  {
    to: "/procurement",
    label: "Procurement Requisitions",
    caption: "Open & approved supply requests",
    tag: "Pipeline",
    value: requisitionsCount.value,
    icon: ShoppingBag,
    toneClass: "bg-secondary-50 text-secondary-600",
  },
  {
    to: "/inventory/items",
    label: "Tracked Inventory Items",
    caption: "Cataloged SKUs & stock units",
    tag: "Catalog",
    value: itemsCount.value,
    icon: Boxes,
    toneClass: "bg-primary-50 text-primary-600",
  },
]);

interface QuickRegister {
  label: string;
  to: string;
}

interface QuickTile {
  to: string;
  title: string;
  desc: string;
  icon: Component;
  toneClass: string;
  registers: QuickRegister[];
}

const quickTiles: QuickTile[] = [
  {
    to: "/programs",
    title: "Programs",
    desc: "Strategic programs, deliverable projects, and field activities.",
    icon: Target,
    toneClass: "bg-secondary-50 text-secondary-600",
    registers: [
      { label: "Programs", to: "/programs" },
      { label: "Projects", to: "/programs/projects" },
      { label: "Activities", to: "/programs/activities" },
    ],
  },
  {
    to: "/beneficiaries",
    title: "Beneficiaries",
    desc: "Recipient profiles, household records, and service deliveries.",
    icon: HeartHandshake,
    toneClass: "bg-success-50 text-success-600",
    registers: [
      { label: "Profiles", to: "/beneficiaries" },
      { label: "Deliveries", to: "/beneficiaries/deliveries" },
    ],
  },
  {
    to: "/fundraising",
    title: "Fundraising",
    desc: "Supporters, grant windows, and incoming contributions.",
    icon: Coins,
    toneClass: "bg-warning-50 text-warning-600",
    registers: [
      { label: "Donors", to: "/fundraising" },
      { label: "Grants", to: "/fundraising/grants" },
      { label: "Donations", to: "/fundraising/donations" },
    ],
  },
  {
    to: "/finance",
    title: "Finance",
    desc: "Chart of accounts, journal postings, and trial balance.",
    icon: Receipt,
    toneClass: "bg-success-50 text-success-600",
    registers: [
      { label: "Accounts", to: "/finance" },
      { label: "Journal", to: "/finance/journal" },
      { label: "Trial Balance", to: "/finance/trial-balance" },
    ],
  },
  {
    to: "/procurement",
    title: "Procurement",
    desc: "Requisitions, purchase orders, receipts, and vendors.",
    icon: ShoppingBag,
    toneClass: "bg-secondary-50 text-secondary-600",
    registers: [
      { label: "Requisitions", to: "/procurement" },
      { label: "Orders", to: "/procurement/orders" },
      { label: "Receipts", to: "/procurement/receipts" },
      { label: "Vendors", to: "/procurement/vendors" },
    ],
  },
  {
    to: "/inventory",
    title: "Inventory",
    desc: "Stock balances, ledger movements, catalog items, and warehouses.",
    icon: Boxes,
    toneClass: "bg-primary-50 text-primary-600",
    registers: [
      { label: "Balances", to: "/inventory" },
      { label: "Movements", to: "/inventory/movements" },
      { label: "Items", to: "/inventory/items" },
      { label: "Warehouses", to: "/inventory/warehouses" },
    ],
  },
  {
    to: "/organizations",
    title: "Organization",
    desc: "Branches, departments, and team members.",
    icon: Building2,
    toneClass: "bg-info-50 text-info-600",
    registers: [
      { label: "Branches", to: "/organizations" },
      { label: "Departments", to: "/organizations/departments" },
      { label: "Members", to: "/organizations/members" },
      { label: "Audit Log", to: "/organizations/audit" },
    ],
  },
];

async function loadDashboardData() {
  if (!tenantStore.currentOrganizationId) return;
  isLoading.value = true;
  try {
    const [progs, bens, donors, grants, reqs, pendingReqs, items, pendingReceipts, alerts] =
      await Promise.all([
        programsApi.getPrograms({ limit: 1 }).catch(() => emptyPage(1)),
        beneficiariesApi.getBeneficiaries({ limit: 1 }).catch(() => emptyPage(1)),
        fundraisingApi.getDonors({ limit: 1 }).catch(() => emptyPage(1)),
        fundraisingApi.getGrants({ limit: 1 }).catch(() => emptyPage(1)),
        procurementApi.getRequisitions({ limit: 1 }).catch(() => emptyPage(1)),
        procurementApi
          .getRequisitions({ authorization_status: "submitted", limit: 1 })
          .catch(() => emptyPage(1)),
        inventoryApi.getItems({ limit: 1 }).catch(() => emptyPage(1)),
        procurementApi
          .getGoodsReceipts({ inspection_state: "pending_inspection", limit: 1 })
          .catch(() => emptyPage(1)),
        inventoryApi.getAlerts().catch(() => null),
      ]);

    programsCount.value = progs.count;
    beneficiariesCount.value = bens.count;
    donorsCount.value = donors.count;
    grantsCount.value = grants.count;
    requisitionsCount.value = reqs.count;
    itemsCount.value = items.count;
    pendingApprovalsCount.value = pendingReqs.count;
    pendingInspectionsCount.value = pendingReceipts.count;
    lowStockAlertsCount.value = alerts?.reorder_alerts?.length ?? 0;
    expiringBatchesCount.value = alerts?.expiring_batches?.length ?? 0;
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
  <div class="page-container gap-6">
    <div class="page-header items-center">
      <div>
        <h1 class="page-title">Overview</h1>
        <p class="page-subtitle" v-if="tenantStore.currentOrganization">
          <strong class="text-highlighted">{{ tenantStore.currentOrganization.name }}</strong>
          · {{ tenantStore.currentOrganization.role }}
        </p>
      </div>
    </div>

    <div
      v-if="!tenantStore.currentOrganizationId"
      class="card flex flex-col items-center justify-center text-center py-14 px-6 gap-3"
    >
      <div class="size-12 rounded-full bg-warning-50 text-warning flex items-center justify-center mb-1">
        <AlertCircle :size="26" />
      </div>
      <h2 class="text-lg font-semibold text-highlighted">No Organization Selected</h2>
      <p class="text-muted text-sm max-w-md">
        Select or create an organization in the header to get started.
      </p>
    </div>

    <div v-else class="flex flex-col gap-6">
      <!-- Key Metrics Grid (Balanced 3x2 on desktop, 2x3 on tablet) -->
      <div v-if="isLoading && programsCount === null" class="card">
        <SkeletonLoader :rows="3" :header="true" header-width="240px" />
      </div>

      <section aria-label="Key metrics" v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="kpi in kpis"
          :key="kpi.to"
          class="card group p-5 flex flex-col gap-4 hover:border-border-hover hover:shadow-sm transition-all duration-150"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="size-8.5 rounded-sm flex items-center justify-center shrink-0" :class="kpi.toneClass">
                <component :is="kpi.icon" :size="17" />
              </div>
              <span class="text-xs font-semibold uppercase tracking-wider text-muted">
                {{ kpi.tag }}
              </span>
            </div>
            <router-link
              :to="kpi.to"
              class="text-dimmed hover:text-primary p-1 rounded-sm hover:bg-muted transition-colors"
              :aria-label="`Open ${kpi.label}`"
            >
              <ArrowUpRight :size="15" aria-hidden="true" />
            </router-link>
          </div>

          <div class="flex flex-col gap-0.5">
            <span class="metric-val text-[1.75rem] font-bold tracking-tight text-highlighted tabular-nums leading-none">
              {{ kpi.value ?? "–" }}
            </span>
            <span class="text-sm font-semibold text-toned mt-1.5">{{ kpi.label }}</span>
            <span class="text-xs text-muted">{{ kpi.caption }}</span>
          </div>
        </div>
      </section>

      <!-- Actionable Items Needing Attention -->
      <section v-if="attentionItems.length > 0" aria-label="Needs attention" class="flex flex-col gap-3">
        <h2 class="text-base font-semibold text-highlighted tracking-tight">Needs Attention</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <router-link
            v-for="item in attentionItems"
            :key="item.to + item.label"
            :to="item.to"
            class="card p-4 flex items-center justify-between gap-3 no-underline hover:border-border-hover hover:shadow-xs transition-all"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div
                class="size-8.5 rounded-sm border flex items-center justify-center shrink-0"
                :class="item.toneClass"
              >
                <component :is="item.icon" :size="16" aria-hidden="true" />
              </div>
              <div class="min-w-0">
                <div class="text-base font-bold text-highlighted tabular-nums leading-tight">
                  {{ item.count }}
                </div>
                <div class="text-xs text-muted truncate">{{ item.label }}</div>
              </div>
            </div>
            <ArrowUpRight :size="15" class="text-dimmed shrink-0" aria-hidden="true" />
          </router-link>
        </div>
      </section>

      <!-- Workspaces Directory -->
      <section aria-label="Workspaces" class="flex flex-col gap-3.5">
        <div class="flex items-baseline justify-between gap-2">
          <div>
            <h2 class="text-base font-semibold text-highlighted tracking-tight">Workspaces</h2>
            <p class="text-[0.8125rem] text-muted">
              Jump directly to any area.
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <div
            v-for="tile in quickTiles"
            :key="tile.to"
            class="card p-5 flex flex-col justify-between gap-4 hover:border-border-hover transition-colors"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <div
                  class="size-8.5 rounded-sm flex items-center justify-center shrink-0 mt-0.5"
                  :class="tile.toneClass"
                >
                  <component :is="tile.icon" :size="17" />
                </div>
                <div>
                  <router-link
                    :to="tile.to"
                    class="tile font-semibold text-[0.9375rem] text-highlighted hover:text-primary no-underline transition-colors"
                  >
                    {{ tile.title }}
                  </router-link>
                  <p class="text-xs text-muted leading-snug mt-1">
                    {{ tile.desc }}
                  </p>
                </div>
              </div>
              <router-link
                :to="tile.to"
                class="text-dimmed hover:text-primary p-1 rounded-sm hover:bg-muted transition-colors shrink-0"
                :aria-label="`Open ${tile.title}`"
              >
                <ArrowUpRight :size="15" />
              </router-link>
            </div>

            <div class="flex flex-wrap gap-1.5 pt-3 border-t border-muted">
              <router-link
                v-for="reg in tile.registers"
                :key="reg.to"
                :to="reg.to"
                class="px-2.5 py-1 rounded-sm bg-muted hover:bg-elevated border border-default text-xs font-medium text-toned hover:text-highlighted no-underline transition-colors"
              >
                {{ reg.label }}
              </router-link>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
