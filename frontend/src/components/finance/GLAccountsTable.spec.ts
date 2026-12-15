import { describe, it, expect, vi, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import GLAccountsTable from "./GLAccountsTable.vue";
import type { GLAccount } from "@/types/finance";

const mockAccounts: GLAccount[] = [
  {
    id: "acc-1",
    code: "1010",
    name: "Cash and Bank",
    account_type: "asset",
    currency: "USD",
    is_active: true,
  },
  {
    id: "acc-2",
    code: "2010",
    name: "Accounts Payable",
    account_type: "liability",
    currency: "USD",
    is_active: true,
  },
  {
    id: "acc-3",
    code: "5010",
    name: "Emergency Relief Supplies",
    account_type: "expense",
    currency: "USD",
    is_active: true,
  },
];

describe("GLAccountsTable", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders accounts table with all accounts", () => {
    const wrapper = mount(GLAccountsTable, {
      props: {
        glAccounts: mockAccounts,
      },
    });

    expect(wrapper.text()).toContain("1010");
    expect(wrapper.text()).toContain("Cash and Bank");
    expect(wrapper.text()).toContain("2010");
    expect(wrapper.text()).toContain("Accounts Payable");
    expect(wrapper.findAll("tbody tr").length).toBe(3);
  });

  it("emits filtersChange on debounced search query", async () => {
    vi.useFakeTimers();
    const wrapper = mount(GLAccountsTable, {
      props: {
        glAccounts: mockAccounts,
      },
    });

    const searchInput = wrapper.find('input[type="search"]');
    await searchInput.setValue("Relief");
    vi.advanceTimersByTime(300);

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ search: "Relief" });
  });

  it("emits filtersChange immediately on account type filter", async () => {
    const wrapper = mount(GLAccountsTable, {
      props: {
        glAccounts: mockAccounts,
      },
    });

    const select = wrapper.find("select.filter-select");
    await select.setValue("liability");

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ account_type: "liability" });
  });

  it("shows filter empty state when server returns zero matching accounts", async () => {
    const wrapper = mount(GLAccountsTable, {
      props: {
        glAccounts: [],
      },
    });

    const searchInput = wrapper.find('input[type="search"]');
    await searchInput.setValue("nonexistent code or keyword");

    expect(wrapper.findAll("tbody tr").length).toBe(0);
    expect(wrapper.text()).toContain("No Accounts Found");
    expect(wrapper.text()).toContain("No accounts match your current search and filter criteria.");
  });

  it("emits update:page when PaginationBar page changes", async () => {
    const wrapper = mount(GLAccountsTable, {
      props: {
        glAccounts: mockAccounts,
        page: 1,
        pageSize: 2,
        totalItems: 10,
      },
    });

    const nextBtn = wrapper.find('button[aria-label="Next page"]');
    await nextBtn.trigger("click");

    expect(wrapper.emitted("update:page")).toEqual([[2]]);
  });

  it("emits openCreateAccount event when button clicked", async () => {
    const wrapper = mount(GLAccountsTable, {
      props: {
        glAccounts: mockAccounts,
      },
    });

    const btn = wrapper.find("button.btn-primary");
    await btn.trigger("click");

    expect(wrapper.emitted("openCreateAccount")).toHaveLength(1);
  });
});
