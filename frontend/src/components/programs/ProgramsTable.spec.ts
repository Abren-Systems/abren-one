import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { useTenantStore } from "@/stores/tenant";
import ProgramsTable from "./ProgramsTable.vue";

const mockPrograms = [
  {
    id: "prog-1",
    organization_id: "org-1",
    name: "Health & Nutrition Response",
    description: "Multi-year health program",
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    is_active: true,
    status: "active",
  },
  {
    id: "prog-2",
    organization_id: "org-1",
    name: "Emergency Relief",
    description: "Rapid response program",
    start_date: null,
    end_date: null,
    is_active: true,
    status: "active",
  },
];

let pinia: ReturnType<typeof createPinia>;

describe("ProgramsTable.vue", () => {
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

  it("renders all programs in a table", () => {
    const wrapper = mount(ProgramsTable, {
      props: { programs: mockPrograms },
      global: { plugins: [pinia] },
    });

    const rows = wrapper.findAll("tbody tr");
    expect(rows.length).toBe(2);
    expect(rows[0].text()).toContain("Health & Nutrition Response");
    expect(rows[1].text()).toContain("Emergency Relief");
  });

  it("emits filtersChange on debounced search query", async () => {
    vi.useFakeTimers();
    const wrapper = mount(ProgramsTable, {
      props: { programs: mockPrograms },
      global: { plugins: [pinia] },
    });

    const searchInput = wrapper.find("input[type='search']");
    await searchInput.setValue("emergency");
    vi.advanceTimersByTime(300);

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ search: "emergency" });
  });

  it("shows empty state when no programs exist", () => {
    const wrapper = mount(ProgramsTable, {
      props: { programs: [] },
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("tbody").exists()).toBe(false);
    expect(wrapper.text()).toContain("No Programs Found");
  });

  it("emits openCreateProgram when button clicked", async () => {
    const wrapper = mount(ProgramsTable, {
      props: { programs: mockPrograms },
      global: { plugins: [pinia] },
    });

    await wrapper.find("button.btn-primary").trigger("click");
    expect(wrapper.emitted("openCreateProgram")).toBeTruthy();
  });

  it("hides create program button when user role is member", () => {
    const store = useTenantStore();
    store.organizations[0].role = "member";

    const wrapper = mount(ProgramsTable, {
      props: { programs: mockPrograms },
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("button.btn-primary").exists()).toBe(false);
  });
});
