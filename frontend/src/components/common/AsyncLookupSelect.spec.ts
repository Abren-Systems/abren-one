import { describe, it, expect, afterEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import AsyncLookupSelect from "./AsyncLookupSelect.vue";

const baseOptions = [
  { value: "1", label: "Fatima Ali (individual - high)" },
  { value: "2", label: "Mohamed Family (household - critical)" },
];

describe("AsyncLookupSelect.vue", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders initial options and emits update:modelValue on select", async () => {
    const wrapper = mount(AsyncLookupSelect, {
      props: {
        id: "ben-select",
        modelValue: "",
        options: baseOptions,
        placeholder: "Select Recipient",
      },
    });

    const select = wrapper.find("select#ben-select");
    expect(select.findAll("option")).toHaveLength(3);

    await select.setValue("2");
    expect(wrapper.emitted("update:modelValue")).toEqual([["2"]]);
  });

  it("filters local options when fetchOptions is omitted", async () => {
    const wrapper = mount(AsyncLookupSelect, {
      props: {
        modelValue: "",
        options: baseOptions,
      },
    });

    await wrapper.find('input[type="search"]').setValue("Mohamed");
    const optionTexts = wrapper.findAll("select option").map((o) => o.text());
    expect(optionTexts).toContain("Mohamed Family (household - critical)");
    expect(optionTexts).not.toContain("Fatima Ali (individual - high)");
  });

  it("debounces remote fetchOptions and preserves currently selected option", async () => {
    vi.useFakeTimers();
    const fetchOptions = vi
      .fn<(q: string) => Promise<Array<{ value: string; label: string }>>>()
      .mockResolvedValue([{ value: "99", label: "Remote Match (household - medium)" }]);

    const wrapper = mount(AsyncLookupSelect, {
      props: {
        modelValue: "1",
        options: baseOptions,
        fetchOptions,
      },
    });

    await wrapper.find('input[type="search"]').setValue("Remote");
    expect(fetchOptions).not.toHaveBeenCalled();

    vi.advanceTimersByTime(300);
    await flushPromises();

    expect(fetchOptions).toHaveBeenCalledWith("Remote");
    const optionTexts = wrapper.findAll("select option").map((o) => o.text());
    expect(optionTexts).toContain("Remote Match (household - medium)");
    expect(optionTexts).toContain("Fatima Ali (individual - high)");
  });

  it("falls back to local options if remote search rejects", async () => {
    vi.useFakeTimers();
    const fetchOptions = vi
      .fn<(q: string) => Promise<Array<{ value: string; label: string }>>>()
      .mockRejectedValue(new Error("Network failure"));

    const wrapper = mount(AsyncLookupSelect, {
      props: {
        modelValue: "",
        options: baseOptions,
        fetchOptions,
      },
    });

    await wrapper.find('input[type="search"]').setValue("Fatima");
    vi.advanceTimersByTime(300);
    await flushPromises();

    const optionTexts = wrapper.findAll("select option").map((o) => o.text());
    expect(optionTexts).toContain("Fatima Ali (individual - high)");
    expect(optionTexts).not.toContain("Mohamed Family (household - critical)");
  });

  it("allows clearing back to empty string when allowEmpty is true", async () => {
    const wrapper = mount(AsyncLookupSelect, {
      props: {
        id: "grant-select",
        modelValue: "1",
        options: baseOptions,
        placeholder: "None (Optional)",
        allowEmpty: true,
      },
    });

    const select = wrapper.find("select#grant-select");
    const emptyOpt = select.find('option[value=""]');
    expect(emptyOpt.attributes("disabled")).toBeUndefined();

    await select.setValue("");
    expect(wrapper.emitted("update:modelValue")).toEqual([[""]]);
  });
});
