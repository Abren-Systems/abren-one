import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import MembersTable from "./MembersTable.vue";
import { useTenantStore } from "@/stores/tenant";
import { useAuthStore } from "@/stores/auth";
import type { Member } from "@/types/organization";

const mockMembers: Member[] = [
  {
    membership_id: "mem-1",
    user_id: "user-1",
    username: "owner-user",
    email: "owner@example.org",
    role: "owner",
    status: "active",
    is_active: true,
  },
  {
    membership_id: "mem-2",
    user_id: "user-2",
    username: "staff-active",
    email: "staff@example.org",
    role: "staff",
    status: "active",
    is_active: true,
  },
  {
    membership_id: "mem-3",
    user_id: "user-3",
    username: "member-suspended",
    email: "susp@example.org",
    role: "member",
    status: "suspended",
    is_active: false,
  },
];

describe("MembersTable", () => {
  let pinia: Pinia;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  function setupOwner() {
    const auth = useAuthStore();
    auth.user = {
      id: "user-1",
      username: "owner-user",
      email: "owner@example.org",
      first_name: "Owner",
      last_name: "User",
      is_staff: true,
      is_superuser: false,
    };
    const tenant = useTenantStore();
    tenant.organizations = [
      {
        organization_id: "org-1",
        name: "Org",
        slug: "org",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenant.selectOrganization("org-1");
  }

  it("renders lifecycle actions for other members when owner", async () => {
    setupOwner();
    const wrapper = mount(MembersTable, {
      props: { members: mockMembers },
      global: { plugins: [pinia] },
    });

    expect(wrapper.text()).toContain("+ New Member");
    expect(wrapper.text()).toContain("You");

    const rows = wrapper.findAll("tbody tr");
    expect(rows.length).toBe(3);
    // Self row has no Suspend/Revoke buttons
    expect(rows[0].findAll("button").length).toBe(0);
    // Active non-self row has Suspend + Revoke
    expect(rows[1].text()).toContain("Suspend");
    expect(rows[1].text()).toContain("Revoke");
    // Suspended non-self row has Activate + Revoke
    expect(rows[2].text()).toContain("Activate");
    expect(rows[2].text()).toContain("Revoke");

    await rows[1].find("button").trigger("click");
    expect(wrapper.emitted("suspendMember")?.[0]).toEqual(["mem-2"]);
  });

  it("hides management controls when user is staff", () => {
    const tenant = useTenantStore();
    tenant.organizations = [
      {
        organization_id: "org-1",
        name: "Org",
        slug: "org",
        role: "staff",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenant.selectOrganization("org-1");

    const wrapper = mount(MembersTable, {
      props: { members: mockMembers },
      global: { plugins: [pinia] },
    });

    expect(wrapper.text()).not.toContain("+ New Member");
    expect(wrapper.findAll("tbody button").length).toBe(0);
  });
});
