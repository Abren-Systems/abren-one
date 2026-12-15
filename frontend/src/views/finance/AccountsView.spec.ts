import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import AccountsView from "./AccountsView.vue";
import { useTenantStore } from "@/stores/tenant";
import { financeApi } from "@/api/modules/finance";

describe("AccountsView.vue", () => {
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

  it("inspects a GL account on row click via getAccount", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
      },
    ];
    tenantStore.selectOrganization("org-1");

    const accountSummary = {
      id: "acc-1",
      organization_id: "org-1",
      code: "1010",
      name: "Operating Cash",
      account_type: "asset" as const,
      currency: "USD",
      is_active: true,
    };

    vi.spyOn(financeApi, "getAccounts").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [accountSummary],
    });
    const getAccountSpy = vi.spyOn(financeApi, "getAccount").mockResolvedValue({
      ...accountSummary,
      parent_id: null,
      description: "Primary USD cash operating account",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/finance", component: AccountsView }],
    });
    await router.push("/finance");
    await router.isReady();

    const wrapper = mount(AccountsView, {
      global: { plugins: [router] },
    });
    await flushPromises();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(getAccountSpy).toHaveBeenCalledWith("acc-1");
    expect(wrapper.text()).toContain("Primary USD cash operating account");
    expect(wrapper.text()).toContain("Top-level Account");
  });
});
