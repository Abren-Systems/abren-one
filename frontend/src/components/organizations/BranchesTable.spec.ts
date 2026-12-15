import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { useTenantStore } from "@/stores/tenant";
import BranchesTable from "./BranchesTable.vue";

const mockBranches = [
  {
    id: "branch-1",
    organization_id: "org-1",
    name: "Headquarters",
    code: "HQ",
    is_headquarters: true,
    is_active: true,
  },
  {
    id: "branch-2",
    organization_id: "org-1",
    name: "Field Office North",
    code: "FO-N",
    is_headquarters: false,
    is_active: true,
  },
];

let pinia: ReturnType<typeof createPinia>;

describe("BranchesTable.vue", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    const store = useTenantStore();
    store.organizations = [
      {
        organization_id: "org-1",
        name: "Test Org",
        slug: "test-org",
        role: "admin",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    store.selectOrganization("org-1");
  });

  it("renders all branches in a table", () => {
    const wrapper = mount(BranchesTable, {
      props: { branches: mockBranches },
      global: { plugins: [pinia] },
    });

    const rows = wrapper.findAll("tbody tr");
    expect(rows.length).toBe(2);
    expect(rows[0].text()).toContain("Headquarters");
    expect(rows[0].text()).toContain("HQ");
    expect(rows[1].text()).toContain("Field Office North");
  });

  it("emits filtersChange on debounced search query", async () => {
    vi.useFakeTimers();
    const wrapper = mount(BranchesTable, {
      props: { branches: mockBranches },
      global: { plugins: [pinia] },
    });

    const searchInput = wrapper.find("input[type='search']");
    await searchInput.setValue("north");
    vi.advanceTimersByTime(300);

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ search: "north" });
  });

  it("shows empty state when no branches exist", () => {
    const wrapper = mount(BranchesTable, {
      props: { branches: [] },
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("tbody").exists()).toBe(false);
    expect(wrapper.text()).toContain("No Branches Found");
  });

  it("emits openCreateBranch when button clicked", async () => {
    const wrapper = mount(BranchesTable, {
      props: { branches: mockBranches },
      global: { plugins: [pinia] },
    });

    await wrapper.find("button.btn-primary").trigger("click");
    expect(wrapper.emitted("openCreateBranch")).toBeTruthy();
  });

  it("hides create branch button when user role is member", () => {
    const store = useTenantStore();
    store.organizations[0].role = "member";

    const wrapper = mount(BranchesTable, {
      props: { branches: mockBranches },
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("button.btn-primary").exists()).toBe(false);
  });
});
