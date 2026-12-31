import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import DonationsView from "./DonationsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { fundraisingApi } from "@/api/modules/fundraising";

describe("DonationsView.vue", () => {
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

  it("loads donations and opens RecordDonationModal", async () => {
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

    vi.spyOn(fundraisingApi, "getDonors").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "donor-1",
          organization_id: "org-1",
          name: "Global Relief Partner",
          donor_type: "institutional",
          email: "grants@relief.org",
          status: "active",
          is_active: true,
        },
      ],
    });
    vi.spyOn(fundraisingApi, "getGrants").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(fundraisingApi, "getDonations").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "don-1",
          organization_id: "org-1",
          donor_id: "donor-1",
          donor_name: "Global Relief Partner",
          grant_id: null,
          amount: "12500.00",
          currency: "USD",
          received_at: "2026-04-01T00:00:00Z",
          payment_method: "bank_transfer",
          status: "confirmed",
          program_id: null,
        },
      ],
    });
    const recordSpy = vi.spyOn(fundraisingApi, "recordDonation").mockResolvedValue({
      donation_id: "don-2",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/fundraising/donations", component: DonationsView }],
    });
    await router.push("/fundraising/donations");
    await router.isReady();

    const wrapper = mount(DonationsView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Global Relief Partner");
    expect(wrapper.text()).toContain("12500.00");

    const recordBtn = wrapper
      .findAll("button")
      .find((b) => b.text().includes("+ Record Donation"));
    expect(recordBtn).toBeDefined();
    await recordBtn!.trigger("click");
    expect(wrapper.find("dialog[open]").exists()).toBe(true);

    await wrapper.find("#don-amount").setValue("5000");
    await wrapper.find("form.modal-form").trigger("submit");
    await flushPromises();

    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        donor_id: "donor-1",
        amount: 5000,
        currency: "USD",
      })
    );
  });
});
