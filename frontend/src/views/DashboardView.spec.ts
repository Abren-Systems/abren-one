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

const mockItem = <T>(partial: Record<string, unknown>): T => partial as unknown as T;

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

    vi.spyOn(programsApi, "getPrograms").mockResolvedValue(pageOf([mockItem({ id: "p1" })], 1));
    vi.spyOn(beneficiariesApi, "getBeneficiaries").mockResolvedValue(
      pageOf([mockItem({ id: "b1" })], 2)
    );
    vi.spyOn(fundraisingApi, "getDonors").mockResolvedValue(pageOf([mockItem({ id: "d1" })], 1));
    vi.spyOn(fundraisingApi, "getGrants").mockResolvedValue(pageOf([mockItem({ id: "g1" })], 1));
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue(
      pageOf([mockItem({ id: "r1" })], 3)
    );
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue(pageOf([mockItem({ id: "i1" })], 2));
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
        ? pageOf([mockItem({ id: "r1", authorization_status: "submitted" })], 1)
        : pageOf([], 2)
    );
    vi.spyOn(procurementApi, "getGoodsReceipts").mockResolvedValue(
      pageOf([mockItem({ id: "g1", is_fully_inspected: false })], 1)
    );
    vi.spyOn(inventoryApi, "getItems").mockResolvedValue(pageOf([], 0));
    vi.spyOn(inventoryApi, "getAlerts").mockResolvedValue({
      reorder_alerts: [mockItem({ item_id: "i1" }), mockItem({ item_id: "i2" })],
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
