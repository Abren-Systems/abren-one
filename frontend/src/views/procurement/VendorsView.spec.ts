import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import VendorsView from "./VendorsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { procurementApi } from "@/api/modules/procurement";

describe("VendorsView.vue", () => {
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

  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
  });

  it("loads vendors and opens CreateVendorModal with full detail on Edit", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "USD",
      },
    ];
    tenantStore.selectOrganization("org-1");

    const vendorSummary = {
      id: "v-1",
      name: "Sahel Medical Supply",
      vendor_type: "goods",
      tax_id: "TIN-001",
      country: "ET",
      contact_name: "Ali",
      email: "sales@sahelmed.org",
      is_active: true,
      verification_status: "verified",
      default_currency: "USD",
    };

    vi.spyOn(procurementApi, "getVendors").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [vendorSummary],
    });
    const getVendorSpy = vi.spyOn(procurementApi, "getVendor").mockResolvedValue({
      ...vendorSummary,
      phone: "+251-11-555-0199",
      address: "Bole Road 12",
      default_payment_terms: "Net 30",
      deactivation_reason: "",
      notes: "Preferred medical supplier",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/procurement/vendors", component: VendorsView }],
    });
    await router.push("/procurement/vendors");
    await router.isReady();

    const wrapper = mount(VendorsView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Sahel Medical Supply");
    const editBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Edit");
    expect(editBtn).toBeDefined();
    await editBtn!.trigger("click");
    await flushPromises();

    expect(getVendorSpy).toHaveBeenCalledWith("v-1");
    expect(wrapper.find("dialog[open]").exists()).toBe(true);

    // Save edited vendor (mock rejected update so modal stays open without hitting network)
    const updateSpy = vi
      .spyOn(procurementApi, "updateVendor")
      .mockRejectedValueOnce(new Error("Save failed"));
    await wrapper.find("#create-vendor-form").trigger("submit");
    await flushPromises();
    expect(updateSpy).toHaveBeenCalledWith(
      "v-1",
      expect.objectContaining({ name: "Sahel Medical Supply" })
    );
    expect(wrapper.find("dialog[open]").exists()).toBe(true);
  });

  it("creates, updates, deactivates, and handles vendor load failures", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "USD",
      },
    ];
    tenantStore.selectOrganization("org-1");

    const vendorSummary = {
      id: "v-1",
      name: "Sahel Medical Supply",
      vendor_type: "goods",
      tax_id: "TIN-001",
      country: "ET",
      contact_name: "Ali",
      email: "sales@sahelmed.org",
      is_active: true,
      verification_status: "verified",
      default_currency: "USD",
    };

    vi.spyOn(procurementApi, "getVendors").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [vendorSummary],
    });
    const getVendorSpy = vi
      .spyOn(procurementApi, "getVendor")
      .mockRejectedValueOnce(new Error("Load error"))
      .mockResolvedValueOnce({
        ...vendorSummary,
        phone: "",
        address: "",
        default_payment_terms: "Net 30",
        deactivation_reason: "",
        notes: "",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      });
    const createSpy = vi.spyOn(procurementApi, "createVendor").mockResolvedValue({
      vendor_id: "v-2",
      name: "East Logistics Ltd",
      vendor_type: "goods",
      is_active: true,
      verification_status: "unverified",
    });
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
      routes: [{ path: "/procurement/vendors", component: VendorsView }],
    });
    await router.push("/procurement/vendors");
    await router.isReady();

    const wrapper = mount(VendorsView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    // Create vendor
    const addBtn = wrapper.findAll("button").find((b) => b.text().includes("+ New Vendor"));
    expect(addBtn).toBeDefined();
    await addBtn!.trigger("click");
    await flushPromises();

    const nameInput = wrapper.find("#create-vendor-form input[type='text']");
    await nameInput.setValue("East Logistics Ltd");
    await wrapper.find("#create-vendor-form").trigger("submit");
    await flushPromises();
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ name: "East Logistics Ltd" })
    );

    // Edit error branch followed by successful edit
    const editBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Edit");
    await editBtn!.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Load error");

    await editBtn!.trigger("click");
    await flushPromises();
    expect(getVendorSpy).toHaveBeenCalledTimes(2);
    await wrapper.find("#create-vendor-form").trigger("submit");
    await flushPromises();
    expect(updateSpy).toHaveBeenCalledWith("v-1", expect.objectContaining({ name: "Sahel Medical Supply" }));

    // Deactivate vendor confirmation modal
    const deactivateBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Deactivate");
    expect(deactivateBtn).toBeDefined();
    await deactivateBtn!.trigger("click");
    await flushPromises();
    const confirmDeactivate = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Deactivate Supplier");
    expect(confirmDeactivate).toBeDefined();
    await confirmDeactivate!.trigger("click");
    await flushPromises();
    expect(deactivateSpy).toHaveBeenCalledWith("v-1");
  });
});
