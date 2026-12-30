<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type Component } from "vue";
import { useRoute } from "vue-router";
import packageJson from "../../package.json";
import { usePermissions, type PermissionAction } from "@/composables/usePermissions";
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
  CalendarRange,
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
  History,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  X,
} from "@lucide/vue";

const props = withDefaults(
  defineProps<{
    mobileOpen?: boolean;
  }>(),
  {
    mobileOpen: false,
  }
);

const emit = defineEmits<{
  (e: "close-mobile"): void;
}>();

const route = useRoute();
const { can } = usePermissions();
const isCollapsed = ref(false);
const appVersion = `v${packageJson.version}`;

interface NavItem {
  label: string;
  path: string;
  icon: Component;
  permission?: PermissionAction;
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
      { label: "Fiscal Periods", path: "/finance/fiscal-periods", icon: CalendarRange },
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
      { label: "Audit Log", path: "/organizations/audit", icon: History, permission: "org:view_audit" },
    ],
  },
];

const visibleNavSections = computed(() =>
  navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.permission || can(item.permission)),
    }))
    .filter((section) => section.items.length > 0)
);

const openSections = reactive<Record<string, boolean>>({
  programs: true,
  beneficiaries: true,
  fundraising: true,
  finance: true,
  procurement: true,
  inventory: true,
  organization: true,
});

function isItemActive(itemPath: string): boolean {
  const activeMetaPath = route?.meta?.activeNavPath as string | undefined;
  return route.path === itemPath || activeMetaPath === itemPath;
}

// Keep the section containing the active route expanded and dismiss mobile drawer on navigation
watch(
  () => route.path,
  () => {
    for (const section of navSections) {
      if (section.title && section.items.some((item) => isItemActive(item.path))) {
        openSections[section.id] = true;
      }
    }
    if (props.mobileOpen) {
      emit("close-mobile");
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

function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && props.mobileOpen) {
    emit("close-mobile");
  }
}

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <!-- Mobile Drawer Backdrop -->
  <div
    v-if="mobileOpen"
    class="fixed inset-0 z-40 bg-neutral-900/45 backdrop-blur-xs md:hidden"
    aria-hidden="true"
    @click="emit('close-mobile')"
  />

  <nav
    class="app-nav shrink-0 select-none flex-col bg-muted border-r border-default transition-[width] duration-200 ease-out"
    :class="[
      mobileOpen
        ? 'fixed inset-y-0 left-0 z-50 flex w-(--spacing-sidebar) shadow-xl md:static md:shadow-none'
        : 'hidden md:flex',
      'md:sticky md:top-0 md:h-dvh',
      isCollapsed && !mobileOpen
        ? 'is-collapsed md:w-(--spacing-sidebar-collapsed)'
        : 'md:w-(--spacing-sidebar)',
    ]"
    aria-label="Main Navigation"
  >
    <!-- Sidebar Brand Header -->
    <div
      class="h-(--spacing-header) shrink-0 border-b border-default flex items-center"
      :class="isCollapsed && !mobileOpen ? 'justify-center px-2' : 'justify-between px-3.5'"
    >
      <router-link
        v-if="!isCollapsed || mobileOpen"
        to="/"
        class="flex items-center gap-2.5 no-underline min-w-0"
        title="AbrenOne Home"
      >
        <div
          class="size-7 rounded-md bg-linear-to-br from-primary-600 to-secondary-600 flex items-center justify-center text-inverted shadow-xs shrink-0"
        >
          <Shield :size="15" />
        </div>
        <span class="font-bold text-base tracking-tight text-highlighted truncate">
          AbrenOne
        </span>
      </router-link>

      <button
        v-if="mobileOpen"
        type="button"
        class="md:hidden inline-flex items-center justify-center size-7.5 rounded-sm text-muted hover:text-highlighted hover:bg-elevated bg-transparent border-0 cursor-pointer"
        aria-label="Close navigation menu"
        @click="emit('close-mobile')"
      >
        <X :size="17" />
      </button>

      <button
        type="button"
        class="hidden md:inline-flex items-center justify-center size-7.5 rounded-sm text-muted hover:text-highlighted hover:bg-elevated bg-transparent border-0 cursor-pointer transition-colors shrink-0"
        @click="toggleSidebar"
        :title="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-label="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      >
        <component :is="isCollapsed ? PanelLeftOpen : PanelLeftClose" :size="16" />
      </button>
    </div>

    <!-- Scrollable Module & Register Groups -->
    <div class="flex-1 px-2.5 py-3 flex flex-col gap-2.5 overflow-y-auto overscroll-contain">
      <div
        v-for="section in visibleNavSections"
        :key="section.id"
        class="flex flex-col gap-0.5"
      >
        <button
          v-if="section.title && (!isCollapsed || mobileOpen)"
          type="button"
          class="flex items-center justify-between px-2.5 py-0.75 text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed hover:text-highlighted bg-transparent border-0 cursor-pointer transition-colors"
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
          v-else-if="section.title && isCollapsed && !mobileOpen"
          class="h-px bg-border mx-2 my-1"
        />

        <ul
          v-show="!section.title || (isCollapsed && !mobileOpen) || openSections[section.id]"
          class="list-none flex flex-col gap-0.5"
        >
          <li v-for="item in section.items" :key="item.path">
            <router-link
              :to="item.path"
              class="nav-link group flex items-center gap-2.5 rounded-sm text-[0.8125rem] no-underline transition-all duration-150 border"
              :class="[
                isCollapsed && !mobileOpen ? 'justify-center py-1.75 px-0' : 'px-2.5 py-1.25',
                isItemActive(item.path)
                  ? 'active bg-default text-highlighted border-default font-semibold shadow-xs'
                  : 'border-transparent text-toned font-medium hover:bg-elevated/80 hover:text-highlighted',
              ]"
              :aria-current="isItemActive(item.path) ? 'page' : undefined"
              :title="isCollapsed && !mobileOpen ? item.label : undefined"
            >
              <component
                :is="item.icon"
                class="shrink-0 transition-colors duration-150"
                :class="
                  isItemActive(item.path)
                    ? 'text-primary'
                    : 'text-muted group-hover:text-highlighted'
                "
                :size="15"
              />
              <span v-if="!isCollapsed || mobileOpen" class="truncate">{{ item.label }}</span>
            </router-link>
          </li>
        </ul>
      </div>
    </div>

    <!-- Compact Sidebar Footer -->
    <div
      v-if="!isCollapsed || mobileOpen"
      class="shrink-0 px-3.5 py-2.5 border-t border-default flex items-center justify-between gap-2 text-[0.7rem] text-muted"
    >
      <span class="truncate font-medium">AbrenOne</span>
      <span class="font-mono text-dimmed shrink-0">{{ appVersion }}</span>
    </div>
  </nav>
</template>
