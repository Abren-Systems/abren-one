import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { defineComponent, ref } from "vue";
import { mount } from "@vue/test-utils";
import { usePaginatedList, useServerFilters } from "./useServerPagination";

describe("useServerPagination", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads paginated data, manages page/size/filter changes, and clamps out-of-range pages", async () => {
    const fetcher = vi
      .fn<
        (params: { search?: string; limit: number; offset: number }) => Promise<{
          count: number;
          limit: number;
          offset: number;
          results: string[];
        }>
      >()
      .mockResolvedValueOnce({ count: 30, limit: 10, offset: 0, results: ["a", "b"] })
      .mockResolvedValueOnce({ count: 30, limit: 10, offset: 20, results: ["y", "z"] })
      .mockResolvedValueOnce({ count: 5, limit: 10, offset: 20, results: [] })
      .mockResolvedValueOnce({ count: 5, limit: 10, offset: 0, results: ["only"] });

    const onStart = vi.fn<() => void>();
    const onFinally = vi.fn<() => void>();
    const list = usePaginatedList<string, { search?: string }>(fetcher, {
      defaultPageSize: 10,
      onStart,
      onFinally,
    });

    await list.load();
    expect(list.items.value).toEqual(["a", "b"]);
    expect(list.hasLoaded.value).toBe(true);
    expect(list.pagination.totalItems).toBe(30);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onFinally).toHaveBeenCalledTimes(1);

    // Same page is a no-op
    await list.pagination.setPage(1);
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Advance to page 3
    await list.pagination.setPage(3);
    expect(list.pagination.page).toBe(3);
    expect(fetcher).toHaveBeenLastCalledWith({ limit: 10, offset: 20 });

    // Page 3 now exceeds shrunk total count (5 -> maxPage=1): clamps back to page 1 and reloads
    await list.load(true);
    expect(list.pagination.page).toBe(1);
    expect(list.items.value).toEqual(["only"]);
  });

  it("supports initFilters, setFilters, setPageSize, resetPage, enabled guard, and error callback", async () => {
    let isEnabled = false;
    const onError = vi.fn<(err: unknown) => void>();
    const fetcher = vi
      .fn<(params: { q?: string; limit: number; offset: number }) => Promise<{ count: number; limit: number; offset: number; results: string[] }>>()
      .mockRejectedValue(new Error("Network error"));

    const list = usePaginatedList<string, { q?: string }>(fetcher, {
      enabled: () => isEnabled,
      onError,
    });

    await list.load();
    expect(fetcher).not.toHaveBeenCalled();

    isEnabled = true;
    list.pagination.initFilters({ q: "init" });
    expect(list.pagination.filters).toEqual({ q: "init" });

    // Same size on page 1 is a no-op
    await list.pagination.setPageSize(25);
    expect(fetcher).not.toHaveBeenCalled();

    await list.pagination.setPageSize(50);
    expect(list.pagination.pageSize).toBe(50);
    expect(onError).toHaveBeenCalledTimes(1);

    list.pagination.page = 4;
    list.resetPage();
    expect(list.pagination.page).toBe(1);

    await list.pagination.setFilters({ q: "next" });
    expect(fetcher).toHaveBeenLastCalledWith({ q: "next", limit: 50, offset: 0 });
  });

  it("emits immediate and debounced server filter changes and cleans up timers", async () => {
    const onInitial = vi.fn<(filters: { search: string; status: string }) => void>();
    const onEmit = vi.fn<(filters: { search: string; status: string }) => void>();
    const search = ref("");
    const status = ref("all");

    const Comp = defineComponent({
      setup() {
        useServerFilters({
          getFilters: () => ({ search: search.value, status: status.value }),
          immediateSources: [status],
          debouncedSources: [search],
          debounceMs: 150,
          onInitial,
          onEmit,
        });
        return {};
      },
      template: "<div />",
    });

    const wrapper = mount(Comp);
    expect(onInitial).toHaveBeenCalledWith({ search: "", status: "all" });

    // Debounced input waits until delay elapses
    search.value = "water";
    await wrapper.vm.$nextTick();
    expect(onEmit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(150);
    expect(onEmit).toHaveBeenCalledWith({ search: "water", status: "all" });

    // Immediate dropdown clears pending debounced timer and emits at once
    search.value = "health";
    await wrapper.vm.$nextTick();
    status.value = "active";
    await wrapper.vm.$nextTick();
    expect(onEmit).toHaveBeenCalledTimes(2);
    expect(onEmit).toHaveBeenLastCalledWith({ search: "health", status: "active" });
    vi.advanceTimersByTime(200);
    expect(onEmit).toHaveBeenCalledTimes(2);

    // Unmount clears pending debounce timer cleanly
    search.value = "cancelled";
    await wrapper.vm.$nextTick();
    wrapper.unmount();
    vi.advanceTimersByTime(200);
    expect(onEmit).toHaveBeenCalledTimes(2);
  });
});
