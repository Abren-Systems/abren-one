<script setup lang="ts">
import { reactive, ref, watch, type Component } from "vue";
import { useRoute } from "vue-router";
import {
  LayoutDashboard,
  Target,
  FolderKanban,
  CheckSquare,
  Users,
  Truck,
  HeartHandshake,
  FileBadge2,
  Coins,
  BookOpen,
  FileSpreadsheet,
  Scale,
  ClipboardList,
  ShoppingBag,
  PackageCheck,
  Store,
  Boxes,
  ArrowLeftRight,
  Tags,
  Warehouse,
  GitBranch,
  Network,
  UserCheck,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-vue-next";

const route = useRoute();
const isCollapsed = ref(false);

interface NavItem {
  label: string;
  path: string;
  icon: Component;
}

interface NavSection {
  id: string;
  title?: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    id: "overview",
    items: [{ label: "Overview", path: "/", icon: LayoutDashboard }],
  },
  {
    id: "programs",
    title: "Programs",
    items: [
      { label: "Programs", path: "/programs", icon: Target },
      { label: "Projects", path: "/programs/projects", icon: FolderKanban },
      { label: "Activities", path: "/programs/activities", icon: CheckSquare },
    ],
  },
  {
    id: "beneficiaries",
    title: "Beneficiaries",
    items: [
      { label: "Profiles", path: "/beneficiaries", icon: Users },
      { label: "Deliveries", path: "/beneficiaries/deliveries", icon: Truck },
    ],
  },
  {
    id: "fundraising",
    title: "Fundraising",
    items: [
      { label: "Donors", path: "/fundraising", icon: HeartHandshake },
      { label: "Grants", path: "/fundraising/grants", icon: FileBadge2 },
      { label: "Donations", path: "/fundraising/donations", icon: Coins },
    ],
  },
  {
    id: "finance",
    title: "Finance",
    items: [
      { label: "Accounts", path: "/finance", icon: BookOpen },
      { label: "Journal", path: "/finance/journal", icon: FileSpreadsheet },
      { label: "Trial Balance", path: "/finance/trial-balance", icon: Scale },
    ],
  },
  {
    id: "procurement",
    title: "Procurement",
    items: [
      { label: "Requisitions", path: "/procurement", icon: ClipboardList },
      { label: "Orders", path: "/procurement/orders", icon: ShoppingBag },
      { label: "Receipts", path: "/procurement/receipts", icon: PackageCheck },
      { label: "Vendors", path: "/procurement/vendors", icon: Store },
    ],
  },
  {
    id: "inventory",
    title: "Inventory",
    items: [
      { label: "Balances", path: "/inventory", icon: Boxes },
      { label: "Movements", path: "/inventory/movements", icon: ArrowLeftRight },
      { label: "Items", path: "/inventory/items", icon: Tags },
      { label: "Warehouses", path: "/inventory/warehouses", icon: Warehouse },
    ],
  },
  {
    id: "organization",
    title: "Organization",
    items: [
      { label: "Branches", path: "/organizations", icon: GitBranch },
      { label: "Departments", path: "/organizations/departments", icon: Network },
      { label: "Members", path: "/organizations/members", icon: UserCheck },
    ],
  },
];

const openSections = reactive<Record<string, boolean>>({
  programs: true,
  beneficiaries: true,
  fundraising: true,
  finance: true,
  procurement: true,
  inventory: true,
  organization: true,
});

// Keep the section containing the active route expanded
watch(
  () => route.path,
  (path) => {
    for (const section of navSections) {
      if (section.title && section.items.some((item) => item.path === path)) {
        openSections[section.id] = true;
      }
    }
  },
  { immediate: true }
);

function toggleSection(id: string) {
  openSections[id] = !openSections[id];
}

function toggleSidebar() {
  isCollapsed.value = !isCollapsed.value;
}
</script>

<template>
  <nav
    class="app-nav shrink-0 select-none flex flex-col justify-between bg-default border-r border-default transition-[width] duration-200 ease-out"
    :class="isCollapsed ? 'is-collapsed w-(--spacing-sidebar-collapsed)' : 'w-(--spacing-sidebar)'"
    aria-label="Main Navigation"
  >
    <div class="px-3 py-4 flex flex-col gap-3 overflow-y-auto">
      <div
        v-for="section in navSections"
        :key="section.id"
        class="flex flex-col gap-0.5"
      >
        <button
          v-if="section.title && !isCollapsed"
          type="button"
          class="flex items-center justify-between px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed hover:text-muted bg-transparent border-0 cursor-pointer transition-colors"
          :aria-expanded="openSections[section.id]"
          @click="toggleSection(section.id)"
        >
          <span>{{ section.title }}</span>
          <ChevronDown
            :size="12"
            class="transition-transform duration-150"
            :class="{ '-rotate-90': !openSections[section.id] }"
          />
        </button>
        <div
          v-else-if="section.title && isCollapsed"
          class="h-px bg-muted mx-2 my-1"
        />

        <ul
          v-show="!section.title || isCollapsed || openSections[section.id]"
          class="list-none flex flex-col gap-0.5"
        >
          <li v-for="item in section.items" :key="item.path">
            <router-link
              :to="item.path"
              class="nav-link group flex items-center gap-2.5 rounded-md text-[0.8125rem] no-underline transition-colors duration-150"
              :class="[
                isCollapsed ? 'justify-center py-2 px-0' : 'px-2.5 py-1.75',
                route.path === item.path
                  ? 'active bg-primary-50 text-primary font-semibold'
                  : 'text-toned font-medium hover:bg-elevated hover:text-highlighted',
              ]"
              :aria-current="route.path === item.path ? 'page' : undefined"
              :title="isCollapsed ? item.label : undefined"
            >
              <component
                :is="item.icon"
                class="shrink-0 transition-colors duration-150"
                :class="
                  route.path === item.path
                    ? 'text-primary'
                    : 'text-muted group-hover:text-highlighted'
                "
                :size="16"
              />
              <span v-if="!isCollapsed" class="truncate">{{ item.label }}</span>
            </router-link>
          </li>
        </ul>
      </div>
    </div>

    <div class="p-3 border-t border-default">
      <button
        type="button"
        class="w-full flex items-center gap-2.5 rounded-md text-[0.8125rem] font-medium text-muted hover:bg-elevated hover:text-highlighted transition-colors duration-150 cursor-pointer"
        :class="isCollapsed ? 'justify-center py-2 px-0' : 'px-2.5 py-1.75'"
        @click="toggleSidebar"
        :title="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-label="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      >
        <component :is="isCollapsed ? PanelLeftOpen : PanelLeftClose" :size="16" />
        <span v-if="!isCollapsed" class="whitespace-nowrap">Collapse</span>
      </button>
    </div>
  </nav>
</template>
