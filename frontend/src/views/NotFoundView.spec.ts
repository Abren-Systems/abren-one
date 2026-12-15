import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import NotFoundView from "./NotFoundView.vue";

describe("NotFoundView.vue", () => {
  it("displays the unmatched route path and return-to-dashboard action", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", component: { template: "<div />" } },
        { path: "/:pathMatch(.*)*", component: NotFoundView },
      ],
    });
    await router.push("/missing/module/page");
    await router.isReady();

    const wrapper = mount(NotFoundView, {
      global: {
        plugins: [router],
        stubs: {
          UButton: { template: "<a><slot /></a>" },
        },
      },
    });

    expect(wrapper.text()).toContain("Page Not Found");
    expect(wrapper.text()).toContain("/missing/module/page");
    expect(wrapper.text()).toContain("Go to Dashboard");
  });
});
