import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useLookupsStore } from "./lookups";
import { useTenantStore } from "./tenant";

describe("useLookupsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("caches and reuses lookup entries within the same tenant", async () => {
    const tenantStore = useTenantStore();
    tenantStore.selectOrganization("org-1");

    const lookups = useLookupsStore();
    const fetcher = vi.fn<() => Promise<Array<{ id: string; name: string }>>>().mockResolvedValue([
      { id: "p1", name: "Health" },
    ]);

    const first = await lookups.resolve("programs", fetcher);
    const second = await lookups.resolve("programs", fetcher);

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("clears cached entries when tenant switches or invalidated", async () => {
    const tenantStore = useTenantStore();
    tenantStore.selectOrganization("org-1");

    const lookups = useLookupsStore();
    const fetcher = vi.fn<() => Promise<Array<{ id: string }>>>().mockResolvedValue([{ id: "p1" }]);

    await lookups.resolve("programs", fetcher);
    expect(lookups.getFresh("programs")).not.toBeNull();

    lookups.invalidate("programs");
    expect(lookups.getFresh("programs")).toBeNull();

    await lookups.resolve("programs", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);

    tenantStore.selectOrganization("org-2");
    await new Promise((r) => setTimeout(r, 0));
    expect(lookups.getFresh("programs")).toBeNull();
  });
});
