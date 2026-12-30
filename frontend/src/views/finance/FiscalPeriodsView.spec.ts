import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import FiscalPeriodsView from "./FiscalPeriodsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { financeApi } from "@/api/modules/finance";
import type { FiscalPeriod } from "@/types/finance";

const SAMPLE_PERIODS: FiscalPeriod[] = [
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
];

function setupTenant(role: "owner" | "admin" | "staff" | "member") {
  const tenantStore = useTenantStore();
  tenantStore.organizations = [
    {
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role,
      status: "active",
      is_active: true,
      base_currency: "ETB",
    },
  ];
  tenantStore.selectOrganization("org-1");
}

let activePinia: Pinia;

describe("FiscalPeriodsView.vue", () => {
  beforeEach(() => {
    activePinia = createPinia();
    setActivePinia(activePinia);
    vi.restoreAllMocks();
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.setAttribute("open", "");
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close() {
        this.removeAttribute("open");
      };
    }
  });

  it("loads fiscal periods and shows open/closed badges and admin controls", async () => {
    setupTenant("owner");
    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue(
      SAMPLE_PERIODS.map((p) => ({ ...p }))
    );

    const wrapper = mount(FiscalPeriodsView, {
      global: { plugins: [activePinia], stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Fiscal Periods");
    expect(wrapper.text()).toContain("FY 2026");
    expect(wrapper.text()).toContain("1 open");
    expect(wrapper.text()).toContain("1 closed");
    expect(wrapper.text()).toContain("Period 1");
    expect(wrapper.text()).toContain("Period 2");
    expect(wrapper.text()).toContain("Close Period");
    expect(wrapper.text()).toContain("Reopen Period");
  });

  it("hides close and reopen action controls for staff role", async () => {
    setupTenant("staff");
    vi.spyOn(financeApi, "getFiscalPeriods").mockResolvedValue(
      SAMPLE_PERIODS.map((p) => ({ ...p }))
    );

    const wrapper = mount(FiscalPeriodsView, {
      global: { plugins: [activePinia], stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Period 1");
    expect(wrapper.text()).not.toContain("Close Period");
    expect(wrapper.text()).not.toContain("Reopen Period");
  });

  it("confirms and executes close and reopen actions via modal", async () => {
    setupTenant("admin");
    const listSpy = vi
      .spyOn(financeApi, "getFiscalPeriods")
      .mockResolvedValueOnce(SAMPLE_PERIODS.map((p) => ({ ...p })))
      .mockResolvedValueOnce([
        { ...SAMPLE_PERIODS[0], is_closed: true },
        { ...SAMPLE_PERIODS[1] },
      ])
      .mockResolvedValueOnce([
        { ...SAMPLE_PERIODS[0], is_closed: true },
        { ...SAMPLE_PERIODS[1], is_closed: false },
      ]);

    const closeSpy = vi.spyOn(financeApi, "closeFiscalPeriod").mockResolvedValue({
      fiscal_year: "2026",
      fiscal_period: 1,
      is_closed: true,
    });
    const reopenSpy = vi.spyOn(financeApi, "reopenFiscalPeriod").mockResolvedValue({
      fiscal_year: "2026",
      fiscal_period: 2,
      is_closed: false,
    });

    const wrapper = mount(FiscalPeriodsView, {
      global: { plugins: [activePinia], stubs: { RouterLink: { template: "<a><slot /></a>" } } },
    });
    await flushPromises();

    const closeBtn = wrapper.findAll("button").find((b) => b.text().includes("Close Period"));
    expect(closeBtn).toBeDefined();
    await closeBtn!.trigger("click");

    const confirmCloseBtn = wrapper.findAll("button").find((b) => b.text().includes("Confirm Close"));
    expect(confirmCloseBtn).toBeDefined();
    await confirmCloseBtn!.trigger("click");
    await flushPromises();

    expect(closeSpy).toHaveBeenCalledWith({ fiscal_year: "2026", fiscal_period: 1 });
    expect(listSpy).toHaveBeenCalledTimes(2);

    const reopenBtn = wrapper
      .findAll("tbody tr")
      .at(1)!
      .findAll("button")
      .find((b) => b.text().includes("Reopen Period"));
    expect(reopenBtn).toBeDefined();
    await reopenBtn!.trigger("click");

    const confirmReopenBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Confirm Reopen"));
    expect(confirmReopenBtn).toBeDefined();
    await confirmReopenBtn!.trigger("click");
    await flushPromises();

    expect(reopenSpy).toHaveBeenCalledWith({ fiscal_year: "2026", fiscal_period: 2 });
    expect(listSpy).toHaveBeenCalledTimes(3);
  });
});
