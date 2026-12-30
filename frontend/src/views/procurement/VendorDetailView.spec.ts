import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import VendorDetailView from "./VendorDetailView.vue";
import { useTenantStore } from "@/stores/tenant";
import { procurementApi } from "@/api/modules/procurement";

describe("VendorDetailView.vue", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeAll(() => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    }
  });

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
      base_currency: "USD",
    }];
    tenant.selectOrganization("org-1");
  });

  it("loads vendor profile and purchase order history", async () => {
    vi.spyOn(procurementApi, "getVendor").mockResolvedValue({
      id: "v-1",
      name: "Sahel Medical Supply",
      vendor_type: "goods",
      tax_id: "TIN-001",
      country: "ET",
      contact_name: "Ali Hassan",
      email: "sales@sahelmed.org",
      phone: "+251-11-555-0199",
      address: "Bole Road 12",
      default_payment_terms: "Net 30",
      default_currency: "USD",
      verification_status: "verified",
      is_active: true,
      deactivation_reason: "",
      notes: "Preferred supplier",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({
      count: 1,
      limit: 100,
      offset: 0,
      results: [{
        id: "po-1",
        order_number: "PO-2026-001",
        vendor_id: "v-1",
        vendor_name: "Sahel Medical Supply",
        requisition_id: null,
        requisition_number: "",
        status: "issued",
        currency: "USD",
        total_amount: "1200.00",
        payment_terms: "Net 30",
        issued_at: "2026-05-01T10:00:00Z",
        created_at: "2026-05-01T09:00:00Z",
        item_count: 1,
      }],
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/vendors", component: { template: "<div />" } },
        { path: "/procurement/vendors/:id", component: VendorDetailView },
        { path: "/procurement/orders/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/procurement/vendors/v-1");
    await router.isReady();

    const wrapper = mount(VendorDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Sahel Medical Supply");
    expect(wrapper.text()).toContain("TIN-001");
    expect(wrapper.text()).toContain("Preferred supplier");

    await wrapper.findAll("[role='tab']").find((t) => t.text().includes("Purchase Orders"))!.trigger("click");
    expect(wrapper.text()).toContain("PO-2026-001");
    expect(wrapper.text()).toContain("1200.00");
  });

  it("updates and deactivates a vendor and handles errors", async () => {
    vi.spyOn(procurementApi, "getVendor").mockResolvedValue({
      id: "v-1",
      name: "Sahel Medical Supply",
      vendor_type: "goods",
      tax_id: "TIN-001",
      country: "ET",
      contact_name: "Ali Hassan",
      email: "sales@sahelmed.org",
      phone: "",
      address: "",
      default_payment_terms: "Net 30",
      default_currency: "USD",
      verification_status: "verified",
      is_active: true,
      deactivation_reason: "",
      notes: "",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({ count: 0, limit: 100, offset: 0, results: [] });
    const updateSpy = vi.spyOn(procurementApi, "updateVendor").mockResolvedValue({
      vendor_id: "v-1",
      name: "Sahel Medical Supply",
      vendor_type: "goods",
      is_active: true,
      verification_status: "verified",
    });
    const deactivateSpy = vi.spyOn(procurementApi, "deactivateVendor").mockResolvedValue({
      vendor_id: "v-1",
      is_active: false,
      deactivation_reason: "Deactivated by administrator",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/vendors", component: { template: "<div />" } },
        { path: "/procurement/vendors/:id", component: VendorDetailView },
      ],
    });
    await router.push("/procurement/vendors/v-1");
    await router.isReady();
    const wrapper = mount(VendorDetailView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    await wrapper.findAll("button").find((b) => b.text().includes("Edit Vendor"))!.trigger("click");
    await wrapper.find("#create-vendor-form").trigger("submit");
    await flushPromises();
    expect(updateSpy).toHaveBeenCalledWith("v-1", expect.objectContaining({ name: "Sahel Medical Supply" }));

    updateSpy.mockRejectedValueOnce(new Error("Vendor update failed."));
    await wrapper.findAll("button").find((b) => b.text().includes("Edit Vendor"))!.trigger("click");
    await wrapper.find("#create-vendor-form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Vendor update failed.");

    await wrapper.findAll("button").find((b) => b.text().trim() === "Deactivate")!.trigger("click");
    await wrapper.findAll("button").find((b) => b.text().includes("Deactivate Supplier"))!.trigger("click");
    await flushPromises();
    expect(deactivateSpy).toHaveBeenCalledWith("v-1");

    deactivateSpy.mockRejectedValueOnce(new Error("Deactivate failed."));
    await wrapper.findAll("button").find((b) => b.text().trim() === "Deactivate")!.trigger("click");
    await wrapper.findAll("button").find((b) => b.text().includes("Deactivate Supplier"))!.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Deactivate failed.");
  });
});
