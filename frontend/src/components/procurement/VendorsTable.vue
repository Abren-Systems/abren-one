<script setup lang="ts">
import type { Vendor } from "@/types/procurement";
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
      <div></div>
      <button
        v-if="can('procurement:create_vendor')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-vendor')"
      >
        + Register Supplier
      </button>
    </div>

    <div class="card table-card" tabindex="0" role="region" aria-label="Vendors table">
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
          <tr v-if="vendors.length === 0">
            <td colspan="7" class="text-center text-muted py-8!">No suppliers registered.</td>
          </tr>
          <tr v-for="v in vendors" :key="v.id">
            <td><strong>{{ v.name }}</strong></td>
            <td>{{ v.vendor_type }}</td>
            <td class="code-cell">{{ v.tax_id || "—" }}</td>
            <td>{{ v.contact_name || "—" }}</td>
            <td>{{ v.email || "—" }}</td>
            <td>
              <span
                class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold"
                :class="
                  v.is_active
                    ? 'bg-success-50 text-success-800 border-success-200'
                    : 'bg-error-50 text-error-800 border-error-200'
                "
              >
                {{ v.is_active ? "ACTIVE" : "DEACTIVATED" }}
              </span>
            </td>
            <td>
              <button
                v-if="v.is_active && can('procurement:deactivate_vendor')"
                type="button"
                class="px-2 py-1 text-xs font-medium rounded-xs border border-error-200 bg-error-50 text-error-800 hover:bg-error-100 cursor-pointer"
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
