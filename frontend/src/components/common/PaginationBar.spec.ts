import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import PaginationBar from "./PaginationBar.vue";

describe("PaginationBar.vue", () => {
  it("hides when all items fit on a single first page", () => {
    const wrapper = mount(PaginationBar, {
      props: { page: 1, pageSize: 25, totalItems: 10 },
    });
    expect(wrapper.find("nav").exists()).toBe(false);
  });

  it("renders range and emits page updates when items span multiple pages", async () => {
    const wrapper = mount(PaginationBar, {
      props: { page: 2, pageSize: 25, totalItems: 60 },
    });
    expect(wrapper.text()).toContain("Showing 26–50 of 60");
    expect(wrapper.text()).toContain("Page 2 of 3");

    await wrapper.find('button[aria-label="Next page"]').trigger("click");
    expect(wrapper.emitted("update:page")?.[0]).toEqual([3]);

    await wrapper.find('button[aria-label="Previous page"]').trigger("click");
    expect(wrapper.emitted("update:page")?.[1]).toEqual([1]);
  });
});
