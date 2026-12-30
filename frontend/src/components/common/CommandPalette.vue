<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from "vue";
import { routerKey } from "vue-router";
import { ArrowRight, Search } from "@lucide/vue";
import ModalDialog from "@/components/common/ModalDialog.vue";

interface DestinationItem {
  label: string;
  group: string;
  path: string;
  keywords: string;
}

const DESTINATIONS: DestinationItem[] = [
  { label: "Overview", group: "General", path: "/", keywords: "dashboard home kpi" },
  { label: "Programs", group: "Programs", path: "/programs", keywords: "portfolio strategic" },
  { label: "Projects", group: "Programs", path: "/programs/projects", keywords: "budget deliverable" },
  { label: "Activities", group: "Programs", path: "/programs/activities", keywords: "field tasks" },
  { label: "Profiles", group: "Beneficiaries", path: "/beneficiaries", keywords: "recipients households" },
  { label: "Deliveries", group: "Beneficiaries", path: "/beneficiaries/deliveries", keywords: "aid distributions" },
  { label: "Donors", group: "Fundraising", path: "/fundraising", keywords: "supporters partners" },
  { label: "Grants", group: "Fundraising", path: "/fundraising/grants", keywords: "funding commitments" },
  { label: "Donations", group: "Fundraising", path: "/fundraising/donations", keywords: "contributions payments" },
  { label: "Accounts", group: "Finance", path: "/finance", keywords: "chart ledger gl" },
  { label: "Journal", group: "Finance", path: "/finance/journal", keywords: "entries postings reversals" },
  { label: "Trial Balance", group: "Finance", path: "/finance/trial-balance", keywords: "debits credits report" },
  { label: "Fiscal Periods", group: "Finance", path: "/finance/fiscal-periods", keywords: "accounting periods close lock year" },
  { label: "Requisitions", group: "Procurement", path: "/procurement", keywords: "purchase requests" },
  { label: "Orders", group: "Procurement", path: "/procurement/orders", keywords: "purchase orders po" },
  { label: "Receipts", group: "Procurement", path: "/procurement/receipts", keywords: "grn inspection" },
  { label: "Vendors", group: "Procurement", path: "/procurement/vendors", keywords: "suppliers" },
  { label: "Balances", group: "Inventory", path: "/inventory", keywords: "stock on hand reorder" },
  { label: "Movements", group: "Inventory", path: "/inventory/movements", keywords: "stock ledger transfer issue" },
  { label: "Items", group: "Inventory", path: "/inventory/items", keywords: "catalog sku categories" },
  { label: "Warehouses", group: "Inventory", path: "/inventory/warehouses", keywords: "facilities bins locations" },
  { label: "Branches", group: "Organization", path: "/organizations", keywords: "offices hubs" },
  { label: "Departments", group: "Organization", path: "/organizations/departments", keywords: "units teams" },
  { label: "Members", group: "Organization", path: "/organizations/members", keywords: "users roles access" },
  { label: "Audit Log", group: "Organization", path: "/organizations/audit", keywords: "history events trail security" },
  { label: "Account Settings", group: "Account", path: "/account", keywords: "profile password email user security" },
];

const props = defineProps<{
  show: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const router = inject(routerKey, null);
const query = ref("");
const activeIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return DESTINATIONS;
  return DESTINATIONS.filter(
    (d) =>
      d.label.toLowerCase().includes(q) ||
      d.group.toLowerCase().includes(q) ||
      d.keywords.toLowerCase().includes(q)
  );
});

watch(
  () => props.show,
  async (open) => {
    if (open) {
      query.value = "";
      activeIndex.value = 0;
      await nextTick();
      inputRef.value?.focus();
    }
  }
);

watch(filtered, () => {
  activeIndex.value = 0;
});

function navigate(item: DestinationItem) {
  router?.push(item.path);
  emit("close");
}

function onKeydown(e: KeyboardEvent) {
  const total = filtered.value.length;
  if (total === 0) return;

  if (e.key === "ArrowDown") {
    e.preventDefault();
    activeIndex.value = (activeIndex.value + 1) % total;
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    activeIndex.value = (activeIndex.value - 1 + total) % total;
  } else if (e.key === "Enter") {
    e.preventDefault();
    const item = filtered.value[activeIndex.value];
    if (item) navigate(item);
  }
}
</script>

<template>
  <ModalDialog :show="show" title="Quick Jump" max-width="520px" @close="emit('close')">
    <div v-if="show" class="flex flex-col gap-3 -mt-2" @keydown="onKeydown">
      <div class="search-input-wrap">
        <Search :size="15" class="search-input-icon" aria-hidden="true" />
        <input
          ref="inputRef"
          v-model="query"
          type="search"
          placeholder="Go to page or workspace..."
          class="search-input search-input--with-icon"
          aria-label="Search navigation destinations"
        />
      </div>

      <ul
        v-if="filtered.length > 0"
        role="listbox"
        aria-label="Matching destinations"
        class="list-none flex flex-col gap-0.5 max-h-72 overflow-y-auto overscroll-contain pr-1"
      >
        <li v-for="(item, idx) in filtered" :key="item.path">
          <button
            type="button"
            role="option"
            :aria-selected="idx === activeIndex"
            class="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-sm text-left text-sm border-0 cursor-pointer transition-colors"
            :class="
              idx === activeIndex
                ? 'bg-primary-50 text-primary font-semibold'
                : 'bg-transparent text-highlighted hover:bg-muted'
            "
            @mouseenter="activeIndex = idx"
            @click="navigate(item)"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="truncate">{{ item.label }}</span>
              <span class="text-xs text-muted font-normal">{{ item.group }}</span>
            </div>
            <ArrowRight
              :size="14"
              class="shrink-0"
              :class="idx === activeIndex ? 'text-primary' : 'text-dimmed'"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>

      <p v-else class="text-sm text-muted text-center py-6">
        No matching workspaces for "{{ query }}".
      </p>
    </div>
  </ModalDialog>
</template>
