import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import TrialBalanceView from "./TrialBalanceView.vue";
import { useTenantStore } from "@/stores/tenant";
import { financeApi } from "@/api/modules/finance";

describe("TrialBalanceView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("loads and renders a balanced trial balance report", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");

    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue([
      {
        fiscal_year: "2026",
        fiscal_period: 1,
        start_date: "2026-01-01",
        end_date: "2026-01-31",
        is_closed: false,
      },
      {
        fiscal_year: "2026",
        fiscal_period: 2,
        start_date: "2026-02-01",
        end_date: "2026-02-28",
        is_closed: true,
      },
    ]);

    const tbSpy = vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue({
      currency: "USD",
      total_debits: "1500.00",
      total_credits: "1500.00",
      is_balanced: true,
      items: [
        {
          account_id: "acc-1",
          code: "1010",
          name: "Cash Reserve",
          account_type: "asset",
          normal_balance: "debit",
          total_debit: "1500.00",
          total_credit: "0.00",
          balance_debit: "1500.00",
          balance_credit: "0.00",
        },
        {
          account_id: "acc-2",
          code: "4010",
          name: "Grant Revenue",
          account_type: "revenue",
          normal_balance: "credit",
          total_debit: "0.00",
          total_credit: "1500.00",
          balance_debit: "0.00",
          balance_credit: "1500.00",
        },
      ],
    });

    const wrapper = mount(TrialBalanceView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Balanced");
    expect(wrapper.text()).toContain("Cash Reserve");
    expect(wrapper.text()).toContain("1500.00");
    expect(tbSpy).toHaveBeenCalledWith({});
  });

  it("filters trial balance by paired fiscal period and currency and supports reset", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");

    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue([
      {
        fiscal_year: "2026",
        fiscal_period: 1,
        start_date: "2026-01-01",
        end_date: "2026-01-31",
        is_closed: false,
      },
    ]);

    const tbSpy = vi.spyOn(financeApi, "getTrialBalance").mockResolvedValue({
      currency: "USD",
      total_debits: "1500.00",
      total_credits: "1500.00",
      is_balanced: true,
      items: [],
    });

    const wrapper = mount(TrialBalanceView, {
      global: { stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    const periodSelect = wrapper.find("select[aria-label='Filter trial balance by fiscal period']");
    const currencySelect = wrapper.find("select[aria-label='Filter trial balance by currency']");

    await periodSelect.setValue("2026::1");
    await flushPromises();
    expect(tbSpy).toHaveBeenLastCalledWith({ fiscal_year: "2026", fiscal_period: 1 });

    await currencySelect.setValue("ETB");
    await flushPromises();
    expect(tbSpy).toHaveBeenLastCalledWith({
      currency: "ETB",
      fiscal_year: "2026",
      fiscal_period: 1,
    });

    const resetBtn = wrapper.findAll("button").find((b) => b.text().includes("Reset"));
    expect(resetBtn).toBeDefined();
    await resetBtn!.trigger("click");
    await flushPromises();
    expect(tbSpy).toHaveBeenLastCalledWith({});
  });
});
