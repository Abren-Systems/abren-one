<script setup lang="ts">
import { ref } from "vue";
import { useRoute } from "vue-router";
import {
  LayoutDashboard,
  Target,
  HeartHandshake,
  Coins,
  Receipt,
  ShoppingBag,
  Boxes,
  Building2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-vue-next";

const route = useRoute();
const isCollapsed = ref(false);

interface NavItem {
  name: string;
  path: string;
  icon: any;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    items: [
      { name: "Overview", path: "/", icon: LayoutDashboard },
    ],
  },
  {
    title: "Operations",
    items: [
      { name: "Programs & Projects", path: "/programs", icon: Target },
      { name: "Beneficiaries & Aid", path: "/beneficiaries", icon: HeartHandshake },
    ],
  },
  {
    title: "Supply & Finance",
    items: [
      { name: "Donors & Grants", path: "/fundraising", icon: Coins },
      { name: "Finance & Ledger", path: "/finance", icon: Receipt },
      { name: "Procurement & Purchasing", path: "/procurement", icon: ShoppingBag },
      { name: "Inventory & Warehouses", path: "/inventory", icon: Boxes },
    ],
  },
  {
    title: "Tenant Governance",
    items: [
      { name: "Organizations", path: "/organizations", icon: Building2 },
    ],
  },
];

function toggleSidebar() {
  isCollapsed.value = !isCollapsed.value;
}
</script>

<template>
  <nav
    class="app-nav"
    :class="{ 'is-collapsed': isCollapsed }"
    aria-label="Main Navigation"
  >
    <div class="nav-scroll-container">
      <div
        v-for="(section, idx) in navSections"
        :key="idx"
        class="nav-section"
      >
        <div v-if="section.title && !isCollapsed" class="section-title">
          {{ section.title }}
        </div>
        <div v-else-if="section.title && isCollapsed" class="section-divider" />

        <ul class="nav-list">
          <li v-for="item in section.items" :key="item.path">
            <router-link
              :to="item.path"
              class="nav-link"
              :class="{ active: route.path === item.path }"
              :aria-current="route.path === item.path ? 'page' : undefined"
              :title="isCollapsed ? item.name : undefined"
            >
              <component :is="item.icon" class="nav-icon" :size="18" />
              <span v-if="!isCollapsed" class="nav-label">{{ item.name }}</span>
            </router-link>
          </li>
        </ul>
      </div>
    </div>

    <!-- Collapse Toggle Footer -->
    <div class="nav-footer">
      <button
        type="button"
        class="collapse-btn"
        @click="toggleSidebar"
        :title="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-label="isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      >
        <component :is="isCollapsed ? PanelLeftOpen : PanelLeftClose" :size="16" />
        <span v-if="!isCollapsed" class="collapse-text">Collapse Navigation</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.app-nav {
  width: 256px;
  background-color: var(--color-surface);
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: width 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  flex-shrink: 0;
  user-select: none;
}

.app-nav.is-collapsed {
  width: 68px;
}

.nav-scroll-container {
  padding: 1.25rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  overflow-y: auto;
}

.nav-section {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.section-title {
  font-size: 0.6875rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-dim);
  padding: 0 0.75rem 0.35rem 0.75rem;
}

.section-divider {
  height: 1px;
  background-color: var(--color-border-subtle);
  margin: 0.375rem 0.5rem;
}

.nav-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5625rem 0.75rem;
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-weight: 500;
  font-size: 0.84375rem;
  text-decoration: none;
  transition: all 0.15s ease;
  position: relative;
}

.nav-link:hover {
  background-color: var(--color-surface-hover);
  color: var(--color-text);
  text-decoration: none;
}

.nav-link.active {
  background-color: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 600;
}

.nav-link.active .nav-icon {
  color: var(--color-primary);
}

.nav-icon {
  color: var(--color-text-muted);
  flex-shrink: 0;
  transition: color 0.15s ease;
}

.nav-link:hover .nav-icon {
  color: var(--color-text);
}

.nav-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.is-collapsed .nav-link {
  justify-content: center;
  padding: 0.625rem 0;
}

.nav-footer {
  padding: 0.75rem;
  border-top: 1px solid var(--color-border);
}

.collapse-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.5rem 0.75rem;
  background: transparent;
  border: none;
  border-radius: var(--radius-md);
  color: var(--color-text-muted);
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.is-collapsed .collapse-btn {
  justify-content: center;
  padding: 0.5rem 0;
}

.collapse-btn:hover {
  background-color: var(--color-surface-hover);
  color: var(--color-text);
}

.collapse-text {
  white-space: nowrap;
}
</style>
