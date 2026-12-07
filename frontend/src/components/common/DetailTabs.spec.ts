import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import DetailTabs from "./DetailTabs.vue";

describe("DetailTabs.vue", () => {
  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "projects", label: "Projects", count: 3 },
    { id: "activities", label: "Activities", count: 7 },
  ];

  it("renders accessible tablist and active selected state", () => {
    const wrapper = mount(DetailTabs, {
      props: {
        tabs,
        modelValue: "projects",
        ariaLabel: "Program details",
      },
    });

    const tablist = wrapper.find('[role="tablist"]');
    expect(tablist.exists()).toBe(true);
    expect(tablist.attributes("aria-label")).toBe("Program details");

    const buttons = wrapper.findAll('[role="tab"]');
    expect(buttons).toHaveLength(3);
    expect(buttons[0].attributes("aria-selected")).toBe("false");
    expect(buttons[1].attributes("aria-selected")).toBe("true");
    expect(buttons[1].text()).toContain("Projects");
    expect(buttons[1].text()).toContain("3");
  });

  it("emits update:modelValue on click and keyboard navigation", async () => {
    const wrapper = mount(DetailTabs, {
      props: {
        tabs,
        modelValue: "overview",
      },
    });

    const buttons = wrapper.findAll('[role="tab"]');
    await buttons[2].trigger("click");
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["activities"]);

    await buttons[0].trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")?.[1]).toEqual(["projects"]);

    await buttons[0].trigger("keydown", { key: "End" });
    expect(wrapper.emitted("update:modelValue")?.[2]).toEqual(["activities"]);
  });
});
