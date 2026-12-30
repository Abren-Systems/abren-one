import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import GLAccountsView from "./GLAccountsView.vue";
import CreateGLAccountModal from "@/components/finance/modals/CreateGLAccountModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { financeApi } from "@/api/modules/finance";

describe("GLAccountsView.vue", () => {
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

  function setOwnerTenant() {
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
  }

  function mockAccounts() {
    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          id: "acc-1",
          organization_id: "org-1",
          code: "1010",
          name: "Operating Cash",
          account_type: "asset",
          currency: "USD",
          is_active: true,
        },
      ],
    });
  }

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/finance", component: GLAccountsView }],
    });
    await router.push("/finance");
    await router.isReady();
    const wrapper = mount(GLAccountsView, { global: { plugins: [pinia, router] } });
    await flushPromises();
    return wrapper;
  }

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
        base_currency: "ETB",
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

    vi.spyOn(financeApi, "getGLAccounts").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [accountSummary],
    });
    const getAccountSpy = vi.spyOn(financeApi, "getGLAccount").mockResolvedValue({
      ...accountSummary,
      parent_id: null,
      description: "Primary USD cash operating account",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/finance", component: GLAccountsView }],
    });
    await router.push("/finance");
    await router.isReady();

    const wrapper = mount(GLAccountsView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(getAccountSpy).toHaveBeenCalledWith("acc-1");
    expect(wrapper.text()).toContain("Primary USD cash operating account");
    expect(wrapper.text()).toContain("Top-level Account");
  });

  it("creates an account and closes the form after success", async () => {
    setOwnerTenant();
    mockAccounts();
    const createSpy = vi.spyOn(financeApi, "createGLAccount").mockResolvedValue({
      account_id: "acc-2",
      code: "5100",
      name: "Program Expenses",
      account_type: "expense",
      currency: "USD",
    });
    const toastStore = useToastStore();
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Account"))!.trigger("click");
    const modal = wrapper.getComponent(CreateGLAccountModal);
    await modal.find("#acc-code").setValue(" 5100 ");
    await modal.find("#acc-name").setValue(" Program Expenses ");
    await modal.find("#acc-type").setValue("expense");
    await modal.find("#acc-desc").setValue("Program delivery costs");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({
      code: "5100",
      name: "Program Expenses",
      account_type: "expense",
      currency: "ETB",
      description: "Program delivery costs",
    });
    expect(wrapper.getComponent(CreateGLAccountModal).props("open")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Account 5100 created successfully.")).toBe(true);
  });

  it("keeps account creation open and displays API field errors", async () => {
    setOwnerTenant();
    mockAccounts();
    vi.spyOn(financeApi, "createGLAccount").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Account could not be created.",
        details: [{ field: "code", message: "This account code already exists.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Account"))!.trigger("click");
    const modal = wrapper.getComponent(CreateGLAccountModal);
    await modal.find("#acc-code").setValue("1010");
    await modal.find("#acc-name").setValue("Duplicate account");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Account could not be created.");
    expect(wrapper.text()).toContain("This account code already exists.");
    expect(wrapper.getComponent(CreateGLAccountModal).props("open")).toBe(true);
  });

  it("shows a clear error when account inspection fails", async () => {
    setOwnerTenant();
    mockAccounts();
    vi.spyOn(financeApi, "getGLAccount").mockRejectedValue(
      new ApiError(503, { detail: "Account details are temporarily unavailable." })
    );
    const wrapper = await mountView();

    await wrapper.find("tbody tr").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Account details are temporarily unavailable.");
    expect(wrapper.findAll("dialog").some((dialog) => dialog.text().includes("1010 · Operating Cash"))).toBe(false);
  });
});
