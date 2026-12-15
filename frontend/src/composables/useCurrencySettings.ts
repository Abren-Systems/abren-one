import { computed } from "vue";
import { getActivePinia } from "pinia";
import { useTenantStore } from "@/stores/tenant";

/**
 * Platform-wide fallback used when no organization base currency is available.
 * Mirrors the backend `DEFAULT_BASE_CURRENCY`.
 */
export const FALLBACK_BASE_CURRENCY = "ETB";

/**
 * Provides the active organization's base currency so that forms can default
 * monetary records to it. The base currency is only a fallback label — callers
 * may still capture an explicit transaction currency.
 */
export function useCurrencySettings() {
  const tenantStore = getActivePinia() ? useTenantStore() : null;

  const baseCurrency = computed(
    () =>
      tenantStore?.currentOrganization?.base_currency?.trim().toUpperCase() ||
      FALLBACK_BASE_CURRENCY
  );

  /** Normalize a user-entered currency, falling back to the base currency. */
  function normalizeCurrency(value: string | null | undefined): string {
    return (value || "").trim().toUpperCase() || baseCurrency.value;
  }

  return { baseCurrency, normalizeCurrency };
}
