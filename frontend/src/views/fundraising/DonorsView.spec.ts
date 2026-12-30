import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import DonorsView from "./DonorsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { fundraisingApi } from "@/api/modules/fundraising";

describe("DonorsView.vue", () => {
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
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it("loads paginated donors and submits CreateDonorModal", async () => {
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

    const donor = {
      id: "donor-1",
      organization_id: "org-1",
      name: "Global Relief Partner",
      donor_type: "foundation",
      email: "grants@globalrelief.org",
      phone: "+1-555-0100",
      status: "active",
      is_active: true,
    };

    vi.spyOn(fundraisingApi, "getDonors").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [donor],
    });
    const createSpy = vi.spyOn(fundraisingApi, "createDonor").mockResolvedValue({
      donor_id: "donor-2",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/fundraising", component: DonorsView },
        { path: "/fundraising/donors/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/fundraising");
    await router.isReady();

    const wrapper = mount(DonorsView, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("Global Relief Partner");
    const addBtn = wrapper.findAll("button").find((b) => b.text().includes("+ New Donor"));
    expect(addBtn).toBeDefined();
    await addBtn!.trigger("click");

    await wrapper.find("input#donor-name").setValue("Sahel Aid Trust");
    await wrapper.find("select#donor-type").setValue("foundation");
    await wrapper.find("input#donor-email").setValue("contact@sahelaid.org");
    await wrapper.find("form").trigger("submit.prevent");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Sahel Aid Trust",
        donor_type: "foundation",
        email: "contact@sahelaid.org",
      })
    );
  });
});
