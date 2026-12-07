import { describe, it, expect, vi, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import BeneficiariesTable from "./BeneficiariesTable.vue";
import type { Beneficiary } from "@/types/beneficiary";

const mockBens: Beneficiary[] = [
  {
    id: "ben-1",
    organization_id: "org-1",
    beneficiary_type: "individual",
    identification_number: "ID-100",
    display_name: "Amina Yusuf",
    first_name: "Amina",
    last_name: "Yusuf",
    household_name: "",
    status: "active",
    vulnerability_level: "high",
    contact_phone: "+251 91 000 0000",
    contact_address: "Camp A",
    is_active: true,
  },
  {
    id: "ben-2",
    organization_id: "org-1",
    beneficiary_type: "household",
    identification_number: "HH-200",
    display_name: "Mohamed Family",
    first_name: "",
    last_name: "",
    household_name: "Mohamed Family",
    status: "active",
    vulnerability_level: "critical",
    contact_phone: "+251 91 111 1111",
    contact_address: "Camp B",
    is_active: true,
  },
];

describe("BeneficiariesTable", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders list of beneficiaries", () => {
    const wrapper = mount(BeneficiariesTable, {
      props: {
        beneficiaries: mockBens,
      },
    });

    expect(wrapper.text()).toContain("Amina Yusuf");
    expect(wrapper.text()).toContain("Mohamed Family");
    expect(wrapper.findAll("tbody tr").length).toBe(2);
  });

  it("emits filtersChange on debounced search query", async () => {
    vi.useFakeTimers();
    const wrapper = mount(BeneficiariesTable, {
      props: {
        beneficiaries: mockBens,
      },
    });

    const searchInput = wrapper.find('input[type="search"]');
    await searchInput.setValue("Mohamed");
    vi.advanceTimersByTime(300);

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ search: "Mohamed" });
  });

  it("emits filtersChange immediately on vulnerability level filter", async () => {
    const wrapper = mount(BeneficiariesTable, {
      props: {
        beneficiaries: mockBens,
      },
    });

    const select = wrapper.find("select.filter-select");
    await select.setValue("critical");

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ vulnerability_level: "critical" });
  });

  it("emits openRegister when Register Beneficiary button is clicked", async () => {
    const wrapper = mount(BeneficiariesTable, {
      props: {
        beneficiaries: mockBens,
      },
    });

    const btn = wrapper.find("button.btn-primary");
    await btn.trigger("click");

    expect(wrapper.emitted("openRegister")).toHaveLength(1);
  });
});
