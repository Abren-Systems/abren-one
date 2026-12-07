import { describe, it, expect, beforeEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import DashboardView from "./DashboardView.vue";
import { useTenantStore } from "@/stores/tenant";
import { programsApi } from "@/api/modules/programs";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { fundraisingApi } from "@/api/modules/fundraising";
import { procurementApi } from "@/api/modules/procurement";
import { inventoryApi } from "@/api/modules/inventory";
import type { PaginatedResponse } from "@/types/api";

const pageOf = <T>(results: T[], count = results.length): PaginatedResponse<T> => ({
  count,
  limit: 1,
  offset: 0,
  results,
});

describe("DashboardView.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("shows empty banner when no organization is selected", () => {
    const wrapper = mount(DashboardView, {
      global: {
        stubs: {
          RouterLink: { template: "<a><slot /></a>" },
        },
      },
    });

    expect(wrapper.text()).toContain("No Organization Selected");
  });

  it("loads and displays operational metrics when tenant is selected", async () => {
    const tenantStore = useTenantStore();
    tenantStore.selectOrganization("org-test");

    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf([{ id: "p1" } as any], 1));
    vi.spyOn(beneficiariesApi, "getBeneficiaries").mockResolvedValue(
      pageOf([{ id: "b1" } as any], 2)
    );
    vi.spyOn(fundraisingApi, "getDonors").mockResolvedValue(pageOf([{ id: "d1" } as any], 1));
    vi.spyOn(fundraisingApi, "getGrants").mockResolvedValue(pageOf([{ id: "g1" } as any], 1));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(
      pageOf([{ id: "r1" } as any], 3)
    );
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue(pageOf([{ id: "i1" } as any], 2));
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(pageOf([], 0));
    vi.spyOn(inventoryApi, "getAlerts").mockResolvedValue({
      reorder_alerts: [],
      expiring_batches: [],
    });

    const wrapper = mount(DashboardView, {
      global: {
        stubs: {
          RouterLink: { template: "<a><slot /></a>" },
        },
      },
    });

    // Wait for promises to settle
    await new Promise((r) => setTimeout(r, 10));

    expect(wrapper.text()).toContain("Overview");
    expect(wrapper.text()).toContain("Active Programs");
    expect(wrapper.text()).toContain("Tracked Inventory Items");
    expect(wrapper.text()).toContain("Procurement Requisitions");

    const metricVals = wrapper.findAll(".metric-val");
    expect(metricVals.length).toBe(6);
    expect(metricVals[0].text()).toBe("1"); // Programs
    expect(metricVals[1].text()).toBe("2"); // Beneficiaries
    expect(metricVals[2].text()).toBe("1"); // Donors
    expect(metricVals[3].text()).toBe("1"); // Grants
    expect(metricVals[4].text()).toBe("3"); // Requisitions
    expect(metricVals[5].text()).toBe("2"); // Items
  });

  it("renders Needs Attention items when approvals, inspections, or stock alerts exist", async () => {
    const tenantStore = useTenantStore();
    tenantStore.selectOrganization("org-test");

    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf([], 0));
    vi.spyOn(beneficiariesApi, "getBeneficiaries").mockResolvedValue(pageOf([], 0));
    vi.spyOn(fundraisingApi, "getDonors").mockResolvedValue(pageOf([], 0));
    vi.spyOn(fundraisingApi, "getGrants").mockResolvedValue(pageOf([], 0));
    vi.spyOn(procurementApi, "getRequisitions").mockImplementation(async (params) =>
      params?.authorization_status === "submitted"
        ? pageOf([{ id: "r1", authorization_status: "submitted" } as any], 1)
        : pageOf([], 2)
    );
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(
      pageOf([{ id: "g1", is_fully_inspected: false } as any], 1)
    );
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue(pageOf([], 0));
    vi.spyOn(inventoryApi, "getAlerts").mockResolvedValue({
      reorder_alerts: [{ item_id: "i1" } as any, { item_id: "i2" } as any],
      expiring_batches: [],
    });

    const wrapper = mount(DashboardView, {
      global: {
        stubs: {
          RouterLink: { template: "<a><slot /></a>" },
        },
      },
    });

    await new Promise((r) => setTimeout(r, 10));

    expect(wrapper.text()).toContain("Needs Attention");
    expect(wrapper.text()).toContain("Requisitions awaiting approval");
    expect(wrapper.text()).toContain("Receipts awaiting inspection");
    expect(wrapper.text()).toContain("Items below reorder threshold");
  });
});
