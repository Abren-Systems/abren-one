import { onBeforeUnmount, reactive, ref, watch, type Ref, type WatchSource } from "vue";
import type { PaginatedResponse } from "@/types/api";

export interface PaginatedListController<F extends Record<string, unknown>> {
  page: number;
  pageSize: number;
  totalItems: number;
  filters: F;
  setPage: (nextPage: number) => Promise<void>;
  setPageSize: (nextSize: number) => Promise<void>;
  setFilters: (nextFilters: F) => Promise<void>;
  initFilters: (nextFilters: F) => void;
}

export interface ManagedPaginatedList<
  T,
  F extends Record<string, unknown> = Record<string, unknown>,
> {
  items: Ref<T[]>;
  hasLoaded: Ref<boolean>;
  pagination: PaginatedListController<F>;
  load: (batchManaged?: boolean) => Promise<void>;
  resetPage: () => void;
}

export interface PaginatedListOptions {
  defaultPageSize?: number;
  enabled?: () => boolean;
  onStart?: () => void;
  onError?: (err: unknown) => void;
  onFinally?: () => void;
}

/**
 * Coordinates offset-paginated server state (`page`, `pageSize`, `totalItems`, `filters`)
 * for a list composable resource.
 */
export function usePaginatedList<
  T,
  F extends Record<string, unknown> = Record<string, unknown>,
>(
  fetcher: (params: F & { limit: number; offset: number }) => Promise<PaginatedResponse<T>>,
  options?: PaginatedListOptions
): ManagedPaginatedList<T, F> {
  const defaultSize = options?.defaultPageSize ?? 25;
  const items = ref<T[]>([]) as Ref<T[]>;
  const hasLoaded = ref(false);

  async function runFetch(): Promise<void> {
    const res = await fetcher({
      ...(pagination.filters as F),
      limit: pagination.pageSize,
      offset: (pagination.page - 1) * pagination.pageSize,
    });
    const results = Array.isArray(res?.results) ? res.results : [];
    const count = typeof res?.count === "number" ? res.count : results.length;

    // If current page is now past the last page (e.g. items shrunk), clamp back and reload
    const maxPage = Math.max(1, Math.ceil(count / pagination.pageSize));
    if (pagination.page > maxPage) {
      pagination.page = maxPage;
      const clampedRes = await fetcher({
        ...(pagination.filters as F),
        limit: pagination.pageSize,
        offset: (pagination.page - 1) * pagination.pageSize,
      });
      items.value = Array.isArray(clampedRes?.results) ? clampedRes.results : [];
      pagination.totalItems =
        typeof clampedRes?.count === "number" ? clampedRes.count : items.value.length;
    } else {
      items.value = results;
      pagination.totalItems = count;
    }
    hasLoaded.value = true;
  }

  async function load(batchManaged = false): Promise<void> {
    if (options?.enabled && !options.enabled()) return;
    if (batchManaged) {
      await runFetch();
      return;
    }
    options?.onStart?.();
    try {
      await runFetch();
    } catch (err: unknown) {
      options?.onError?.(err);
    } finally {
      options?.onFinally?.();
    }
  }

  const pagination = reactive<PaginatedListController<F>>({
    page: 1,
    pageSize: defaultSize,
    totalItems: 0,
    filters: {} as F,
    setPage(nextPage: number) {
      const normalized = Math.max(1, nextPage);
      if (normalized === pagination.page) return Promise.resolve();
      pagination.page = normalized;
      return load();
    },
    setPageSize(nextSize: number) {
      if (nextSize === pagination.pageSize && pagination.page === 1) return Promise.resolve();
      pagination.pageSize = nextSize;
      pagination.page = 1;
      return load();
    },
    setFilters(nextFilters: F) {
      pagination.filters = { ...nextFilters };
      pagination.page = 1;
      return load();
    },
    initFilters(nextFilters: F) {
      pagination.filters = { ...nextFilters };
      pagination.page = 1;
    },
  }) as PaginatedListController<F>;

  function resetPage() {
    pagination.page = 1;
  }

  return {
    items,
    hasLoaded,
    pagination,
    load,
    resetPage,
  };
}

/**
 * Syncs immediate (dropdown/toggle) and debounced (search input) filter sources inside a table
 * component, initializing filters synchronously before parent `onMounted` runs.
 */
export function useServerFilters<F extends Record<string, unknown>>(options: {
  getFilters: () => F;
  immediateSources?: WatchSource<unknown>[];
  debouncedSources?: WatchSource<unknown>[];
  debounceMs?: number;
  onInitial?: (filters: F) => void;
  onEmit: (filters: F) => void;
}): void {
  options.onInitial?.(options.getFilters());

  let timer: ReturnType<typeof setTimeout> | null = null;

  if (options.immediateSources?.length) {
    watch(options.immediateSources, () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      options.onEmit(options.getFilters());
    });
  }

  if (options.debouncedSources?.length) {
    watch(options.debouncedSources, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        options.onEmit(options.getFilters());
      }, options.debounceMs ?? 250);
    });
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer);
  });
}
