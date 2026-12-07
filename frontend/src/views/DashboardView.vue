<script setup lang="ts">
import { onMounted, ref, watch, type Component } from "vue";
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

interface QuickTile {
  to: string;
  title: string;
  desc: string;
  icon: Component;
  toneClass: string;
}

const quickTiles: QuickTile[] = [
  {
    to: "/programs",
    title: "Programs",
    desc: "Strategic programs, projects, and field activities",
    icon: Target,
    toneClass: "bg-secondary-50 text-secondary-600",
  },
  {
    to: "/beneficiaries",
    title: "Beneficiaries",
    desc: "Recipient profiles and service deliveries",
    icon: HeartHandshake,
    toneClass: "bg-success-50 text-success-600",
  },
  {
    to: "/fundraising",
    title: "Fundraising",
    desc: "Donors, institutional grants, and donations",
    icon: Coins,
    toneClass: "bg-warning-50 text-warning-600",
  },
  {
    to: "/organizations",
    title: "Organization",
    desc: "Branches, departments, and team members",
    icon: Building2,
    toneClass: "bg-info-50 text-info-600",
  },
  {
    to: "/finance",
    title: "Finance",
    desc: "Accounts, journal entries, and trial balance",
    icon: Receipt,
    toneClass: "bg-success-50 text-success-600",
  },
  {
    to: "/procurement",
    title: "Procurement",
    desc: "Requisitions, orders, receipts, and vendors",
    icon: ShoppingBag,
    toneClass: "bg-secondary-50 text-secondary-600",
  },
  {
    to: "/inventory",
    title: "Inventory",
    desc: "Balances, movements, items, and warehouses",
    icon: Boxes,
    toneClass: "bg-primary-50 text-primary-600",
  },
];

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
  <div class="page-container gap-7">
    <div class="page-header items-center">
      <div>
        <h1 class="page-title text-[1.625rem]">Operations Overview</h1>
        <p class="page-subtitle" v-if="tenantStore.currentOrganization">
          Active tenant: <strong>{{ tenantStore.currentOrganization.name }}</strong> ({{ tenantStore.currentOrganization.role }})
        </p>
      </div>
      <div
        v-if="tenantStore.currentOrganizationId"
        class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-success-50 border border-success-200 text-success-800 text-xs font-semibold tracking-wide"
      >
        <span class="size-1.5 rounded-full bg-success"></span>
        <span>Tenant Active</span>
      </div>
    </div>

    <div
      v-if="!tenantStore.currentOrganizationId"
      class="card flex flex-col items-center justify-center text-center py-14 px-6 gap-3"
    >
      <div class="size-14 rounded-full bg-warning-50 text-warning flex items-center justify-center mb-2">
        <AlertCircle :size="32" />
      </div>
      <h2 class="text-xl font-semibold text-highlighted">No Organization Selected</h2>
      <p class="text-muted text-sm">
        Please select or provision an organization to access operational records.
      </p>
    </div>

    <div v-else class="flex flex-col gap-7">
      <div v-if="isLoading && programsCount === null" class="card">
        <SkeletonLoader :rows="3" :header="true" header-width="250px" />
      </div>

      <div v-else class="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5">
        <div class="card p-5 flex flex-col gap-4">
          <div class="flex items-center justify-between">
            <div class="size-9.5 rounded-md bg-secondary-50 text-secondary-600 flex items-center justify-center">
              <Target :size="20" />
            </div>
            <span class="text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">Programs</span>
          </div>
          <div class="flex flex-col gap-1">
            <span class="metric-val text-3xl font-bold tracking-tight text-highlighted tabular-nums leading-none">
              {{ programsCount ?? "–" }}
            </span>
            <span class="text-[0.8125rem] text-muted font-medium">Active Programs</span>
          </div>
        </div>

        <div class="card p-5 flex flex-col gap-4">
          <div class="flex items-center justify-between">
            <div class="size-9.5 rounded-md bg-success-50 text-success-600 flex items-center justify-center">
              <HeartHandshake :size="20" />
            </div>
            <span class="text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">Registered</span>
          </div>
          <div class="flex flex-col gap-1">
            <span class="metric-val text-3xl font-bold tracking-tight text-highlighted tabular-nums leading-none">
              {{ beneficiariesCount ?? "–" }}
            </span>
            <span class="text-[0.8125rem] text-muted font-medium">Beneficiaries</span>
          </div>
        </div>

        <div class="card p-5 flex flex-col gap-4">
          <div class="flex items-center justify-between">
            <div class="size-9.5 rounded-md bg-info-50 text-info-600 flex items-center justify-center">
              <Building2 :size="20" />
            </div>
            <span class="text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">Partners</span>
          </div>
          <div class="flex flex-col gap-1">
            <span class="metric-val text-3xl font-bold tracking-tight text-highlighted tabular-nums leading-none">
              {{ donorsCount ?? "–" }}
            </span>
            <span class="text-[0.8125rem] text-muted font-medium">Registered Donors</span>
          </div>
        </div>

        <div class="card p-5 flex flex-col gap-4">
          <div class="flex items-center justify-between">
            <div class="size-9.5 rounded-md bg-warning-50 text-warning-600 flex items-center justify-center">
              <Coins :size="20" />
            </div>
            <span class="text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">Funding</span>
          </div>
          <div class="flex flex-col gap-1">
            <span class="metric-val text-3xl font-bold tracking-tight text-highlighted tabular-nums leading-none">
              {{ grantsCount ?? "–" }}
            </span>
            <span class="text-[0.8125rem] text-muted font-medium">Active Grants</span>
          </div>
        </div>

        <div class="card p-5 flex flex-col gap-4">
          <div class="flex items-center justify-between">
            <div class="size-9.5 rounded-md bg-secondary-50 text-secondary-600 flex items-center justify-center">
              <ShoppingBag :size="20" />
            </div>
            <span class="text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">Pipeline</span>
          </div>
          <div class="flex flex-col gap-1">
            <span class="metric-val text-3xl font-bold tracking-tight text-highlighted tabular-nums leading-none">
              {{ requisitionsCount ?? "–" }}
            </span>
            <span class="text-[0.8125rem] text-muted font-medium">Procurement Requisitions</span>
          </div>
        </div>

        <div class="card p-5 flex flex-col gap-4">
          <div class="flex items-center justify-between">
            <div class="size-9.5 rounded-md bg-primary-50 text-primary-600 flex items-center justify-center">
              <Boxes :size="20" />
            </div>
            <span class="text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">Catalog</span>
          </div>
          <div class="flex flex-col gap-1">
            <span class="metric-val text-3xl font-bold tracking-tight text-highlighted tabular-nums leading-none">
              {{ itemsCount ?? "–" }}
            </span>
            <span class="text-[0.8125rem] text-muted font-medium">Tracked Inventory Items</span>
          </div>
        </div>
      </div>

      <div class="card flex flex-col gap-5 p-6">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-[1.0625rem] font-semibold text-highlighted tracking-tight">
              Workspaces
            </h3>
            <p class="text-[0.8125rem] text-muted mt-0.5">
              Direct access to operational registers
            </p>
          </div>
        </div>

        <div class="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
          <router-link
            v-for="tile in quickTiles"
            :key="tile.to"
            :to="tile.to"
            class="tile group flex flex-col p-5 border border-default rounded-md no-underline bg-default hover:border-primary-200 hover:bg-muted/50 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-150"
          >
            <div class="flex items-center justify-between mb-3.5">
              <div
                class="size-8 rounded-sm flex items-center justify-center"
                :class="tile.toneClass"
              >
                <component :is="tile.icon" :size="18" />
              </div>
              <ArrowRight
                class="text-dimmed group-hover:text-primary group-hover:translate-x-0.75 transition-all duration-150"
                :size="16"
              />
            </div>
            <span class="font-semibold text-[0.9375rem] text-highlighted mb-1.5">{{ tile.title }}</span>
            <span class="text-[0.8125rem] text-muted leading-snug">{{ tile.desc }}</span>
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>
