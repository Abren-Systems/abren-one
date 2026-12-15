import { ref, watch } from "vue";
import { defineStore } from "pinia";
import { useTenantStore } from "@/stores/tenant";

export type LookupKey =
  | "programs"
  | "projects"
  | "beneficiaries"
  | "donors"
  | "grants"
  | "gl_accounts"
  | "vendors"
  | "requisitions"
  | "categories"
  | "warehouses"
  | "items";

interface CacheEntry<T> {
  data: T[];
  orgId: string | null;
  fetchedAt: number;
}

const DEFAULT_TTL_MS = 30_000;

export const useLookupsStore = defineStore("lookups", () => {
  const tenantStore = useTenantStore();
  const entries = ref<Partial<Record<LookupKey, CacheEntry<unknown>>>>({});

  watch(
    () => tenantStore.currentOrganizationId,
    () => {
      entries.value = {};
    }
  );

  function getFresh<T>(key: LookupKey, ttlMs = DEFAULT_TTL_MS): T[] | null {
    const entry = entries.value[key] as CacheEntry<T> | undefined;
    if (!entry) return null;
    if (entry.orgId !== tenantStore.currentOrganizationId) return null;
    if (Date.now() - entry.fetchedAt > ttlMs) return null;
    return entry.data;
  }

  function set<T>(key: LookupKey, data: T[]) {
    entries.value[key] = {
      data,
      orgId: tenantStore.currentOrganizationId,
      fetchedAt: Date.now(),
    };
  }

  function invalidate(...keys: LookupKey[]) {
    if (keys.length === 0) {
      entries.value = {};
      return;
    }
    for (const key of keys) {
      delete entries.value[key];
    }
  }

  async function resolve<T>(
    key: LookupKey,
    fetcher: () => Promise<T[]>,
    force = false
  ): Promise<T[]> {
    if (!force) {
      const cached = getFresh<T>(key);
      if (cached !== null) return cached;
    }
    const fresh = await fetcher();
    set(key, fresh);
    return fresh;
  }

  return {
    entries,
    getFresh,
    set,
    invalidate,
    resolve,
  };
});
