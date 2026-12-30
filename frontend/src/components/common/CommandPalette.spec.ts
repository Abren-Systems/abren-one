import { describe, it, expect, beforeAll, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import CommandPalette from "./CommandPalette.vue";

describe("CommandPalette.vue", () => {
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

  it("filters destinations, navigates on Enter and click, and handles empty matches", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", component: { template: "<div />" } },
        { path: "/finance/fiscal-periods", component: { template: "<div />" } },
        { path: "/inventory", component: { template: "<div />" } },
      ],
    });
    await router.push("/");
    await router.isReady();
    const pushSpy = vi.spyOn(router, "push");

    const wrapper = mount(CommandPalette, {
      props: { show: false },
      global: { plugins: [router] },
    });

    await wrapper.setProps({ show: true });
    await flushPromises();

    const searchInput = wrapper.find("input[aria-label='Search navigation destinations']");
    expect(searchInput.exists()).toBe(true);

    // Keyboard navigation through matching items
    await searchInput.setValue("finance");
    await flushPromises();

    const options = wrapper.findAll("button[role='option']");
    expect(options.length).toBeGreaterThanOrEqual(4);

    const container = wrapper.find("div.flex.flex-col.gap-3");
    await container.trigger("keydown", { key: "ArrowDown" });
    await container.trigger("keydown", { key: "ArrowDown" });
    await container.trigger("keydown", { key: "ArrowDown" });
    await container.trigger("keydown", { key: "ArrowUp" });
    // Now index 2 (Trial Balance); move down again -> Fiscal Periods
    await container.trigger("keydown", { key: "ArrowDown" });
    await container.trigger("keydown", { key: "Enter" });
    await flushPromises();

    expect(pushSpy).toHaveBeenCalledWith("/finance/fiscal-periods");
    expect(wrapper.emitted("close")).toBeTruthy();

    // Mouse hover + click navigation
    await searchInput.setValue("balances");
    await flushPromises();
    const balanceBtn = wrapper.find("button[role='option']");
    await balanceBtn.trigger("mouseenter");
    await balanceBtn.trigger("click");
    expect(pushSpy).toHaveBeenCalledWith("/inventory");

    // Empty state
    await searchInput.setValue("nonexistent-xyz-route");
    await flushPromises();
    expect(wrapper.text()).toContain("No matching workspaces");
    await container.trigger("keydown", { key: "Enter" });
  });
});
