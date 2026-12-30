import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import RequisitionsView from "./RequisitionsView.vue";
import CreateRequisitionModal from "@/components/procurement/modals/CreateRequisitionModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { procurementApi } from "@/api/modules/procurement";
import type { PurchaseRequisition } from "@/types/procurement";

describe("RequisitionsView.vue", () => {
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

  function setOwnerTenant() {
    const tenant = useTenantStore();
    tenant.organizations = [{
      organization_id: "org-1",
      name: "Al Makhtum",
      slug: "al-makhtum",
      role: "owner",
      status: "active",
      is_active: true,
      base_currency: "ETB",
    }];
    tenant.selectOrganization("org-1");
  }

  function mockRequisitions(authorizationStatus: "draft" | "submitted") {
    vi.spyOn(procurementApi, "getRequisitions").mockResolvedValue({
      count: 1,
      limit: 25,
      offset: 0,
      results: [{
        id: "req-1",
        requisition_number: "REQ-2026-001",
        title: "Medical Supplies",
        authorization_status: authorizationStatus,
        currency: "USD",
        total_estimated_cost: "1500.00",
        requested_by: "u-1",
        approved_by: null,
        approved_at: null,
        created_at: "2026-06-01T10:00:00Z",
        item_count: 2,
      }],
    });
  }

  function makeRequisitionDetail(): PurchaseRequisition {
    return {
      id: "req-1",
      requisition_number: "REQ-2026-001",
      title: "Medical Supplies",
      authorization_status: "draft",
      currency: "USD",
      total_estimated_cost: 1500,
      requested_by: "u-1",
      approved_by: null,
      approved_at: null,
      rejection_reason: "",
      notes: "Urgent clinic restock",
      created_at: "2026-06-01T10:00:00Z",
      item_count: 1,
      items: [
        {
          id: "ri-1",
          description: "First Aid Kits",
          quantity: 30,
          unit: "kits",
          estimated_unit_price: 50,
          line_total: 1500,
          program_id: null,
          activity_id: null,
          department_id: null,
          allocated_quantity: 0,
          outstanding_quantity: 30,
        },
      ],
    };
  }

  async function mountView() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement/requisitions", component: RequisitionsView },
        { path: "/procurement/requisitions/:id", component: { template: "<div />" } },
      ],
    });
    await router.push("/procurement/requisitions");
    await router.isReady();
    const wrapper = mount(RequisitionsView, { global: { plugins: [pinia, router] } });
    await flushPromises();
    return wrapper;
  }

  it("loads requisitions and displays authorization pipeline", async () => {
    setOwnerTenant();
    mockRequisitions("submitted");
    const wrapper = await mountView();

    expect(wrapper.text()).toContain("REQ-2026-001");
    expect(wrapper.text()).toContain("Medical Supplies");
    expect(wrapper.text()).toContain("Approve");
  });

  it("shows a clear error when loading a requisition for editing fails", async () => {
    setOwnerTenant();
    mockRequisitions("draft");
    vi.spyOn(procurementApi, "getRequisition").mockRejectedValue(
      new Error("Requisition details unavailable.")
    );
    const wrapper = await mountView();

    const editButton = wrapper.findAll("button").find((button) => button.text() === "Edit");
    await editButton!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Requisition details unavailable.");
    expect(wrapper.getComponent(CreateRequisitionModal).props("show")).toBe(false);
  });

  it("requires a nonblank rejection reason and preserves the dialog when rejection fails", async () => {
    setOwnerTenant();
    mockRequisitions("submitted");
    const rejectSpy = vi.spyOn(procurementApi, "rejectRequisition").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Rejection was not accepted.",
        details: [{ field: "rejection_reason", message: "A more specific reason is required.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    const rejectButton = wrapper.findAll("button").find((button) => button.text() === "Reject");
    await rejectButton!.trigger("click");
    await flushPromises();
    expect(wrapper.find("#req-reject-reason").exists()).toBe(true);

    const form = wrapper.find("form.modal-form");
    await wrapper.find("#req-reject-reason").setValue("   ");
    await form.trigger("submit");
    await flushPromises();
    expect(rejectSpy).not.toHaveBeenCalled();

    await wrapper.find("#req-reject-reason").setValue("  Missing delivery plan  ");
    await form.trigger("submit");
    await flushPromises();

    expect(rejectSpy).toHaveBeenCalledWith("req-1", "Missing delivery plan");
    expect(wrapper.text()).toContain("Rejection was not accepted.");
    expect(wrapper.text()).toContain("A more specific reason is required.");
    const rejectDialog = wrapper.findAll("dialog").find((dialog) =>
      dialog.text().includes("Reject Purchase Requisition")
    );
    if (!rejectDialog) throw new Error("Rejection dialog was not rendered.");
    expect((rejectDialog.element as HTMLDialogElement).open).toBe(true);
  });

  it("creates a requisition and closes the editor after a successful save", async () => {
    setOwnerTenant();
    mockRequisitions("draft");
    const toastStore = useToastStore();
    const createSpy = vi.spyOn(procurementApi, "createRequisition").mockResolvedValue({
      requisition_id: "req-2",
      requisition_number: "REQ-2026-002",
      title: "Clinic supplies",
      authorization_status: "draft",
      total_estimated_cost: "0.00",
    });
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Requisition"))!.trigger("click");
    const editor = wrapper.getComponent(CreateRequisitionModal);
    expect(editor.props("show")).toBe(true);
    editor.vm.$emit("submit", {
      title: "Clinic supplies",
      currency: "USD",
      notes: "",
      items: [],
    });
    await flushPromises();

    expect(createSpy).toHaveBeenCalledWith({
      title: "Clinic supplies",
      currency: "USD",
      notes: "",
      items: [],
    });
    expect(wrapper.getComponent(CreateRequisitionModal).props("show")).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Requisition created." && toast.kind === "success")).toBe(
      true
    );
  });

  it("loads a draft before editing and saves changes successfully", async () => {
    setOwnerTenant();
    mockRequisitions("draft");
    const toastStore = useToastStore();
    vi.spyOn(procurementApi, "getRequisition").mockResolvedValue(makeRequisitionDetail());
    const updateSpy = vi.spyOn(procurementApi, "updateRequisition").mockResolvedValue({
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      title: "Updated medical supplies",
      authorization_status: "draft",
      total_estimated_cost: "1800.00",
    });
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text() === "Edit")!.trigger("click");
    await flushPromises();
    const editor = wrapper.getComponent(CreateRequisitionModal);
    expect(editor.props("show")).toBe(true);
    expect(editor.props("requisition")).toMatchObject({ id: "req-1", title: "Medical Supplies" });
    editor.vm.$emit("submit", {
      title: "Updated medical supplies",
      currency: "USD",
      notes: "Updated estimate",
      items: [],
    });
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith("req-1", {
      title: "Updated medical supplies",
      currency: "USD",
      notes: "Updated estimate",
      items: [],
    });
    expect(wrapper.getComponent(CreateRequisitionModal).props("show")).toBe(false);
    expect(
      toastStore.toasts.some((toast) => toast.message === "Draft requisition updated." && toast.kind === "success")
    ).toBe(true);
  });

  it("keeps the creation dialog open and surfaces validation errors after a failed save", async () => {
    setOwnerTenant();
    mockRequisitions("draft");
    vi.spyOn(procurementApi, "createRequisition").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Requisition could not be created.",
        details: [{ field: "title", message: "A unique purpose is required.", code: "invalid" }],
      })
    );
    const wrapper = await mountView();

    await wrapper.findAll("button").find((button) => button.text().includes("New Requisition"))!.trigger("click");
    wrapper.getComponent(CreateRequisitionModal).vm.$emit("submit", {
      title: "Clinic supplies",
      currency: "USD",
      notes: "",
      items: [],
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Requisition could not be created.");
    expect(wrapper.text()).toContain("A unique purpose is required.");
    expect(wrapper.getComponent(CreateRequisitionModal).props("show")).toBe(true);
  });
});
