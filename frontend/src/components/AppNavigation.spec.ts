import { beforeEach, describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import packageJson from "../../package.json";
import AppNavigation from "./AppNavigation.vue";
import { useTenantStore } from "@/stores/tenant";

describe("AppNavigation.vue", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("shows product branding and the package version in the footer", async () => {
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

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: { template: "<div />" } }],
    });
    await router.push("/");
    await router.isReady();

    const wrapper = mount(AppNavigation, {
      global: { plugins: [router] },
    });

    const footer = wrapper.get("nav > div:last-child");
    const labels = footer.findAll("span").map((label) => label.text());

    expect(labels).toEqual(["AbrenOne", `v${packageJson.version}`]);
    expect(footer.text()).not.toContain("Al Makhtum");

    wrapper.unmount();
  });
});
