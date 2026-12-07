<script setup lang="ts">
import type { Vendor } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import { usePermissions } from "@/composables/usePermissions";

defineProps<{
  vendors: Vendor[];
}>();

const emit = defineEmits<{
  (e: "create-vendor"): void;
  (e: "deactivate-vendor", vendor: Vendor): void;
}>();

const { can } = usePermissions();
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <span v-if="vendors.length > 0" class="text-xs text-muted">
        {{ vendors.length }} {{ vendors.length === 1 ? "supplier" : "suppliers" }}
      </span>
      <div v-else></div>
      <button
        v-if="can('procurement:create_vendor')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-vendor')"
      >
        + Register Supplier
      </button>
    </div>

    <div v-if="vendors.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Suppliers Registered"
        message="No commercial vendors registered yet. Add approved suppliers to issue purchase orders."
      />
    </div>

    <div v-else class="card table-card" tabindex="0" role="region" aria-label="Vendors table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Category</th>
            <th>Tax ID</th>
            <th>Contact</th>
            <th>Email</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="v in vendors" :key="v.id">
            <td><strong>{{ v.name }}</strong></td>
            <td class="capitalize">{{ v.vendor_type }}</td>
            <td class="code-cell">{{ v.tax_id || "—" }}</td>
            <td>{{ v.contact_name || "—" }}</td>
            <td>{{ v.email || "—" }}</td>
            <td>
              <StatusBadge :status="v.is_active ? 'active' : 'deactivated'" />
            </td>
            <td>
              <button
                v-if="v.is_active && can('procurement:deactivate_vendor')"
                type="button"
                class="btn btn-soft-danger btn-xs"
                @click="emit('deactivate-vendor', v)"
              >
                Deactivate
              </button>
              <span v-else class="text-xs text-dimmed">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
