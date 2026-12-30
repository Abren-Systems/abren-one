import { describe, it, expect } from "vitest";
import { defineComponent } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { useUrlQueryFlag, useUrlQueryParam } from "./useUrlQuery";

describe("useUrlQuery", () => {
  it("falls back to plain reactive refs when mounted without Vue Router", () => {
    const Standalone = defineComponent({
      setup() {
        const search = useUrlQueryParam("search", "initial");
        const activeOnly = useUrlQueryFlag("active", false);
        return { search, activeOnly };
      },
      template: "<div />",
    });

    const wrapper = mount(Standalone);
    expect(wrapper.vm.search).toBe("initial");
    expect(wrapper.vm.activeOnly).toBe(false);

    wrapper.vm.search = "water";
    wrapper.vm.activeOnly = true;
    expect(wrapper.vm.search).toBe("water");
    expect(wrapper.vm.activeOnly).toBe(true);
  });

  it("syncs string and boolean query params bidirectionally with Vue Router", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: "/",
          component: defineComponent({
            setup() {
              const search = useUrlQueryParam("search");
              const onlyOpen = useUrlQueryFlag("open");
              return { search, onlyOpen };
            },
            template: "<div>{{ search }}:{{ onlyOpen }}</div>",
          }),
        },
      ],
    });

    await router.push("/?search=nutrition&open=1");
    await router.isReady();

    const wrapper = mount(
      { template: "<router-view />" },
      { global: { plugins: [router] } }
    );
    await flushPromises();

    expect(wrapper.text()).toBe("nutrition:true");

    // Navigate to updated query params and verify refs track route changes
    await router.replace({ query: { search: "shelter" } });
    await flushPromises();
    expect(wrapper.text()).toBe("shelter:false");

    await router.replace({ query: {} });
    await flushPromises();
    expect(wrapper.text()).toBe(":false");
  });

  it("updates router.replace when ref values change", async () => {
    let searchRef!: ReturnType<typeof useUrlQueryParam>;
    let flagRef!: ReturnType<typeof useUrlQueryFlag>;

    const TestPage = defineComponent({
      setup() {
        searchRef = useUrlQueryParam("q");
        flagRef = useUrlQueryFlag("closed");
        return {};
      },
      template: "<div />",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: TestPage }],
    });
    await router.push("/?closed=0");
    await router.isReady();

    mount(TestPage, { global: { plugins: [router] } });
    await flushPromises();
    expect(flagRef.value).toBe(false);

    searchRef.value = "audit";
    flagRef.value = true;
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: "audit", closed: "1" });

    searchRef.value = "";
    flagRef.value = false;
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({});
  });
});
