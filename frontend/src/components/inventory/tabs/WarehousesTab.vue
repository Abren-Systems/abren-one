<script setup lang="ts">
import type { WarehouseSummary } from "@/types/inventory";
import EmptyState from "@/components/common/EmptyState.vue";
import { usePermissions } from "@/composables/usePermissions";

defineProps<{
  warehouses: WarehouseSummary[];
}>();

const emit = defineEmits<{
  (e: "create-warehouse"): void;
  (e: "add-location", warehouseId: string): void;
  (e: "view-warehouse", warehouseId: string): void;
}>();

const { can } = usePermissions();
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <div></div>
      <button
        v-if="can('inventory:create_warehouse')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-warehouse')"
      >
        + New Warehouse
      </button>
    </div>

    <div v-if="warehouses.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Warehouses Registered"
        message="No storage warehouses registered yet. Create a warehouse to organize inventory bins and stock movements."
      />
    </div>

    <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-5">
      <div
        v-for="wh in warehouses"
        :key="wh.id"
        class="card p-5 flex flex-col justify-between"
      >
        <div class="flex justify-between items-start mb-3">
          <div>
            <h3 class="m-0 text-base font-semibold text-highlighted">{{ wh.name }}</h3>
            <span class="text-xs text-muted font-mono">{{ wh.code }}</span>
          </div>
          <span
            class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold"
            :class="
              wh.is_active
                ? 'bg-success-50 text-success-800 border-success-200'
                : 'bg-elevated text-muted border-default'
            "
          >
            {{ wh.is_active ? "Active" : "Inactive" }}
          </span>
        </div>
        <div class="my-2 mb-4 text-sm text-highlighted flex flex-col gap-1">
          <p class="m-0">
            <strong>Type:</strong> {{ wh.warehouse_type.replace(/_/g, " ") }}
          </p>
          <p class="m-0"><strong>Internal Locations:</strong> {{ wh.location_count }}</p>
        </div>
        <div class="flex justify-end gap-2 border-t border-default pt-3">
          <button
            v-if="can('inventory:add_location')"
            type="button"
            class="btn btn-secondary btn-sm"
            @click="emit('add-location', wh.id)"
          >
            + Location
          </button>
          <button
            type="button"
            class="px-3 py-1.5 text-[0.8125rem] font-medium rounded-sm border border-default bg-transparent text-highlighted hover:bg-elevated cursor-pointer"
            @click="emit('view-warehouse', wh.id)"
          >
            View Details
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
