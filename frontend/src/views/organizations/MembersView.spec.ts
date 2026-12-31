import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import MembersView from "./MembersView.vue";
import { useAuthStore } from "@/stores/auth";
import { useTenantStore } from "@/stores/tenant";
import { organizationsApi } from "@/api/modules/organizations";

describe("MembersView.vue", () => {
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

  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.restoreAllMocks();
  });

  it("loads members and suspends an active non-self teammate", async () => {
    const authStore = useAuthStore();
    authStore.user = {
      id: "owner-user-1",
      username: "owner_admin",
      email: "owner@abren.org",
      first_name: "Owner",
      last_name: "Admin",
      is_staff: true,
      is_superuser: false,
    };

    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "USD",
      },
    ];
    tenantStore.selectOrganization("org-1");

    vi.spyOn(organizationsApi, "getMembers").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [
        {
          membership_id: "mem-2",
          user_id: "staff-user-2",
          username: "field_staff",
          email: "staff@abren.org",
          role: "staff",
          status: "active",
          is_active: true,
        },
      ],
    });
    const suspendSpy = vi.spyOn(organizationsApi, "suspendMember").mockResolvedValue({
      membership_id: "mem-2",
      status: "suspended",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/organizations/members", component: MembersView }],
    });
    await router.push("/organizations/members");
    await router.isReady();

    const wrapper = mount(MembersView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    expect(wrapper.text()).toContain("field_staff");
    const suspendBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Suspend");
    expect(suspendBtn).toBeDefined();
    await suspendBtn!.trigger("click");
    await flushPromises();

    expect(suspendSpy).toHaveBeenCalledWith("mem-2");
  });

  it("adds, activates, and revokes members via modals and table controls", async () => {
    const authStore = useAuthStore();
    authStore.user = {
      id: "owner-user-1",
      username: "owner_admin",
      email: "owner@abren.org",
      first_name: "Owner",
      last_name: "Admin",
      is_staff: true,
      is_superuser: false,
    };

    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "USD",
      },
    ];
    tenantStore.selectOrganization("org-1");

    vi.spyOn(organizationsApi, "getMembers").mockResolvedValue({
      count: 2,
      limit: 25,
      offset: 0,
      results: [
        {
          membership_id: "mem-2",
          user_id: "staff-user-2",
          username: "field_staff",
          email: "staff@abren.org",
          role: "staff",
          status: "suspended",
          is_active: false,
        },
        {
          membership_id: "mem-3",
          user_id: "member-user-3",
          username: "viewer_user",
          email: "viewer@abren.org",
          role: "member",
          status: "active",
          is_active: true,
        },
      ],
    });
    const activateSpy = vi.spyOn(organizationsApi, "activateMember").mockResolvedValue({
      membership_id: "mem-2",
      status: "active",
    });
    const revokeSpy = vi.spyOn(organizationsApi, "revokeMember").mockResolvedValue({
      membership_id: "mem-3",
      status: "revoked",
    });
    const addSpy = vi.spyOn(organizationsApi, "addMember").mockResolvedValue({
      membership_id: "mem-4",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/organizations/members", component: MembersView }],
    });
    await router.push("/organizations/members");
    await router.isReady();

    const wrapper = mount(MembersView, { global: { plugins: [pinia, router] } });
    await flushPromises();

    // Activate suspended member
    const activateBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Activate");
    expect(activateBtn).toBeDefined();
    await activateBtn!.trigger("click");
    await flushPromises();
    expect(activateSpy).toHaveBeenCalledWith("mem-2");

    // Revoke active member via confirm modal
    const revokeBtn = wrapper.findAll("button").find((b) => b.text().trim() === "Revoke");
    expect(revokeBtn).toBeDefined();
    await revokeBtn!.trigger("click");
    await flushPromises();
    const confirmRevoke = wrapper
      .findAll("button")
      .find((b) => b.text().trim() === "Revoke Access");
    expect(confirmRevoke).toBeDefined();
    await confirmRevoke!.trigger("click");
    await flushPromises();
    expect(revokeSpy).toHaveBeenCalledWith("mem-2");

    // Add member (validation error on invalid UUID, then valid submit)
    const addBtn = wrapper.findAll("button").find((b) => b.text().includes("+ New Member"));
    expect(addBtn).toBeDefined();
    await addBtn!.trigger("click");
    await flushPromises();

    await wrapper.find("#member-user-id").setValue("not-a-uuid");
    await wrapper.find("form.modal-form").trigger("submit");
    expect(wrapper.text()).toContain("Enter a valid user UUID");

    await wrapper.find("#member-user-id").setValue("550e8400-e29b-41d4-a716-446655440000");
    await wrapper.find("#member-role").setValue("admin");
    await wrapper.find("form.modal-form").trigger("submit");
    await flushPromises();
    expect(addSpy).toHaveBeenCalledWith({
      user_id: "550e8400-e29b-41d4-a716-446655440000",
      role: "admin",
    });
  });
});
