import { describe, it, expect, vi, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import DonorsTable from "./DonorsTable.vue";
import type { Donor } from "@/types/fundraising";

const mockDonors: Donor[] = [
  {
    id: "donor-1",
    organization_id: "org-1",
    name: "Oxfam Foundation",
    donor_type: "foundation",
    status: "active",
    is_active: true,
    email: "contact@oxfam.org",
    phone: "+44 1234 567",
  },
  {
    id: "donor-2",
    organization_id: "org-1",
    name: "Jane Doe",
    donor_type: "individual",
    status: "active",
    is_active: true,
    email: "jane@example.com",
    phone: "+1 555 0101",
  },
];

describe("DonorsTable", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders list of donors", () => {
    const wrapper = mount(DonorsTable, {
      props: {
        donors: mockDonors,
      },
    });

    expect(wrapper.text()).toContain("Oxfam Foundation");
    expect(wrapper.text()).toContain("Jane Doe");
    expect(wrapper.findAll("tbody tr").length).toBe(2);
  });

  it("emits filtersChange on debounced search query", async () => {
    vi.useFakeTimers();
    const wrapper = mount(DonorsTable, {
      props: {
        donors: mockDonors,
      },
    });

    const searchInput = wrapper.find('input[type="search"]');
    await searchInput.setValue("Jane");
    vi.advanceTimersByTime(300);

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ search: "Jane" });
  });

  it("emits filtersChange immediately on donor type filter", async () => {
    const wrapper = mount(DonorsTable, {
      props: {
        donors: mockDonors,
      },
    });

    const select = wrapper.find("select.filter-select");
    await select.setValue("foundation");

    const emitted = wrapper.emitted("filtersChange");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)![0]).toMatchObject({ donor_type: "foundation" });
  });

  it("emits openCreateDonor when Add Donor clicked", async () => {
    const wrapper = mount(DonorsTable, {
      props: {
        donors: mockDonors,
      },
    });

    const btn = wrapper.find("button.btn-primary");
    await btn.trigger("click");

    expect(wrapper.emitted("openCreateDonor")).toHaveLength(1);
  });
});
