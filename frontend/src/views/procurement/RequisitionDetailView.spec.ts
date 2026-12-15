import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import RequisitionDetailView from "./RequisitionDetailView.vue";
import CreateRequisitionModal from "@/components/procurement/modals/CreateRequisitionModal.vue";
import { ApiError } from "@/api/client";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { procurementApi } from "@/api/modules/procurement";
import type { PurchaseRequisition } from "@/types/procurement";

describe("RequisitionDetailView", () => {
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
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");
  }

  function makeRequisition(status: string): PurchaseRequisition {
    return {
      id: "req-1",
      requisition_number: "REQ-2026-001",
      title: "Emergency Medical Supplies",
      authorization_status: status,
      currency: "USD",
      total_estimated_cost: "1500.00",
      requested_by: "user-1",
      approved_by: null,
      approved_at: null,
      rejection_reason: "",
      notes: "Urgent clinic restock",
      created_at: "2026-05-01T10:00:00Z",
      item_count: 1,
      items: [
        {
          id: "ri-1",
          description: "First Aid Kits",
          quantity: 30,
          unit: "kits",
          estimated_unit_price: "50.00",
          line_total: "1500.00",
          program_id: null,
          activity_id: null,
          department_id: null,
          allocated_quantity: "0.00",
          outstanding_quantity: "30.00",
        },
      ],
    };
  }

  function mockRequisitionDetail(requisition: PurchaseRequisition) {
    vi.spyOn(procurementApi, "getRequisition").mockResolvedValue(requisition);
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(procurementApi, "getRequisitionFulfillment").mockResolvedValue({
      requisition_id: requisition.id,
      requisition_number: requisition.requisition_number,
      authorization_status: requisition.authorization_status,
      fulfillment_position: "NOT_FULFILLED",
      items: [],
    });
  }

  async function mountRequisitionDetail() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/procurement/requisitions/:id", component: RequisitionDetailView }],
    });
    await router.push("/procurement/requisitions/req-1");
    await router.isReady();
    const wrapper = mount(RequisitionDetailView, {
      global: { plugins: [pinia, router] },
    });
    await flushPromises();
    return { wrapper, router };
  }

  it("loads requisition details, line items, and linked orders", async () => {
    const tenantStore = useTenantStore();
    tenantStore.organizations = [
      {
        organization_id: "org-1",
        name: "Al Makhtum",
        slug: "al-makhtum",
        role: "owner",
        status: "active",
        is_active: true,
        base_currency: "ETB",
      },
    ];
    tenantStore.selectOrganization("org-1");

    vi.spyOn(procurementApi, "getRequisition").mockResolvedValue({
      id: "req-1",
      requisition_number: "REQ-2026-001",
      title: "Emergency Medical Supplies",
      authorization_status: "submitted",
      currency: "USD",
      total_estimated_cost: "1500.00",
      requested_by: "user-1",
      approved_by: null,
      approved_at: null,
      notes: "Urgent clinic restock",
      created_at: "2026-05-01T10:00:00Z",
      item_count: 1,
      items: [
        {
          id: "ri-1",
          description: "First Aid Kits",
          quantity: 30,
          unit: "kits",
          estimated_unit_price: "50.00",
          line_total: "1500.00",
          program_id: null,
          activity_id: null,
          department_id: null,
          allocated_quantity: "0.00",
          outstanding_quantity: "30.00",
        },
      ],
    });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({
      count: 1,
      limit: 500,
      offset: 0,
      results: [
        {
          id: "po-1",
          order_number: "PO-2026-009",
          vendor_id: "v-1",
          vendor_name: "MedSupply Co",
          requisition_id: "req-1",
          requisition_number: "REQ-2026-001",
          status: "issued",
          currency: "USD",
          total_amount: "1500.00",
          payment_terms: "Net 30",
          issued_at: "2026-05-02T10:00:00Z",
          created_at: "2026-05-02T10:00:00Z",
          item_count: 1,
        },
      ],
    });
    vi.spyOn(procurementApi, "getRequisitionFulfillment").mockResolvedValue({
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      authorization_status: "submitted",
      fulfillment_position: "PARTIALLY_FULFILLED",
      items: [
        {
          item_id: "ri-1",
          description: "First Aid Kits",
          quantity_requested: "30.00",
          unit: "kits",
          quantity_ordered: "20.00",
          quantity_accepted: "10.00",
          quantity_outstanding_order: "10.00",
          quantity_outstanding_delivery: "10.00",
        },
      ],
    });
    const returnSpy = vi.spyOn(procurementApi, "returnRequisition").mockResolvedValue({
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      authorization_status: "draft",
    });

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/procurement", component: { template: "<div />" } },
        { path: "/procurement/requisitions/:id", component: RequisitionDetailView },
      ],
    });
    await router.push("/procurement/requisitions/req-1");
    await router.isReady();

    const wrapper = mount(RequisitionDetailView, {
      global: {
        plugins: [pinia, router],
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain("REQ-2026-001");
    expect(wrapper.text()).toContain("Emergency Medical Supplies");
    expect(wrapper.text()).toContain("First Aid Kits");
    expect(wrapper.text()).toContain("Partially Fulfilled");
    expect(wrapper.text()).toContain("Approve");
    expect(wrapper.text()).toContain("Return to Draft");
    expect(wrapper.text()).toContain("Reject");

    const tabs = wrapper.findAll("[role='tab']");
    await tabs[1].trigger("click");
    expect(wrapper.text()).toContain("10.00 kits");

    await tabs[2].trigger("click");
    expect(wrapper.text()).toContain("PO-2026-009");
    expect(wrapper.text()).toContain("MedSupply Co");

    const returnBtn = wrapper.findAll("button").find((b) => b.text() === "Return to Draft");
    await returnBtn!.trigger("click");
    await flushPromises();
    expect(returnSpy).toHaveBeenCalledWith("req-1");
  });

  it("submits a draft requisition and reloads its updated status", async () => {
    setOwnerTenant();
    const draft = makeRequisition("draft");
    vi.spyOn(procurementApi, "getRequisition")
      .mockResolvedValueOnce(draft)
      .mockResolvedValue({ ...draft, authorization_status: "submitted" });
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({
      count: 0,
      limit: 500,
      offset: 0,
      results: [],
    });
    vi.spyOn(procurementApi, "getRequisitionFulfillment").mockResolvedValue({
      requisition_id: draft.id,
      requisition_number: draft.requisition_number,
      authorization_status: "submitted",
      fulfillment_position: "NOT_FULFILLED",
      items: [],
    });
    const submitSpy = vi.spyOn(procurementApi, "submitRequisition").mockResolvedValue({
      requisition_id: "req-1",
      requisition_number: "REQ-2026-001",
      authorization_status: "submitted",
    });
    const { wrapper } = await mountRequisitionDetail();

    const submitButton = wrapper.findAll("button").find((button) => button.text().includes("Submit for Approval"));
    await submitButton!.trigger("click");
    await flushPromises();

    expect(submitSpy).toHaveBeenCalledWith("req-1");
    expect(wrapper.text()).toContain("Submitted");
  });

  it("requires a rejection reason and displays validation errors from the API", async () => {
    setOwnerTenant();
    mockRequisitionDetail(makeRequisition("submitted"));
    const rejectSpy = vi.spyOn(procurementApi, "rejectRequisition").mockRejectedValue(
      new ApiError(400, {
        detail: "The requisition cannot be rejected in its current state.",
        details: [{ field: "reason", message: "Add a more specific reason.", code: "invalid" }],
      })
    );
    const { wrapper } = await mountRequisitionDetail();

    const rejectButton = wrapper.findAll("button").find((button) => button.text().trim() === "Reject");
    await rejectButton!.trigger("click");
    const modal = wrapper.find("dialog[open]");
    await modal.find("form").trigger("submit");
    expect(rejectSpy).not.toHaveBeenCalled();

    await modal.find("#req-detail-reject-reason").setValue("  Insufficient justification  ");
    await modal.find("form").trigger("submit");
    await flushPromises();

    expect(rejectSpy).toHaveBeenCalledWith("req-1", "Insufficient justification");
    expect(wrapper.text()).toContain("The requisition cannot be rejected in its current state.");
    expect(wrapper.text()).toContain("Add a more specific reason.");
    expect(wrapper.find("dialog[open]").exists()).toBe(true);
  });

  it("keeps the draft editor open when saving changes fails", async () => {
    setOwnerTenant();
    mockRequisitionDetail(makeRequisition("draft"));
    vi.spyOn(procurementApi, "updateRequisition").mockRejectedValue(
      new ApiError(400, { detail: "A requisition line has an invalid estimated price." })
    );
    const { wrapper } = await mountRequisitionDetail();

    const editButton = wrapper.findAll("button").find((button) => button.text().includes("Edit Draft"));
    await editButton!.trigger("click");
    wrapper.getComponent(CreateRequisitionModal).vm.$emit("submit", {
      title: "Emergency Medical Supplies",
      currency: "USD",
      notes: "",
      items: [],
    });
    await flushPromises();

    expect(wrapper.text()).toContain("A requisition line has an invalid estimated price.");
    expect(wrapper.getComponent(CreateRequisitionModal).props("show")).toBe(true);
  });

  it("approves a submitted requisition and reloads its details", async () => {
    setOwnerTenant();
    const submitted = makeRequisition("submitted");
    const getSpy = vi.spyOn(procurementApi, "getRequisition").mockResolvedValue(submitted);
    vi.spyOn(procurementApi, "getOrders").mockResolvedValue({ count: 0, limit: 500, offset: 0, results: [] });
    vi.spyOn(procurementApi, "getRequisitionFulfillment").mockResolvedValue({
      requisition_id: submitted.id,
      requisition_number: submitted.requisition_number,
      authorization_status: submitted.authorization_status,
      fulfillment_position: "NOT_FULFILLED",
      items: [],
    });
    const approveSpy = vi.spyOn(procurementApi, "approveRequisition").mockResolvedValue({
      requisition_id: submitted.id,
      requisition_number: submitted.requisition_number,
      authorization_status: "approved",
      approved_by: "user-2",
      approved_at: "2026-05-02T10:00:00Z",
    });
    const toastStore = useToastStore();
    const { wrapper } = await mountRequisitionDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Approve")!.trigger("click");
    await flushPromises();

    expect(approveSpy).toHaveBeenCalledWith("req-1");
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(toastStore.toasts.some((toast) => toast.message === "Requisition approved.")).toBe(true);
  });

  it("shows API errors when approving a requisition fails", async () => {
    setOwnerTenant();
    const submitted = makeRequisition("submitted");
    mockRequisitionDetail(submitted);
    vi.spyOn(procurementApi, "approveRequisition").mockRejectedValue(
      new ApiError(400, {
        code: "validation_error",
        message: "Approval failed.",
        details: [{ field: "authorization_status", message: "The requisition has already been approved.", code: "invalid" }],
      })
    );
    const { wrapper } = await mountRequisitionDetail();

    await wrapper.findAll("button").find((button) => button.text() === "Approve")!.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Approval failed.");
  });

  it("rejects a requisition with the provided reason and closes the dialog", async () => {
    setOwnerTenant();
    const submitted = makeRequisition("submitted");
    mockRequisitionDetail(submitted);
    const rejectSpy = vi.spyOn(procurementApi, "rejectRequisition").mockResolvedValue({
      requisition_id: submitted.id,
      requisition_number: submitted.requisition_number,
      authorization_status: "rejected",
      rejection_reason: "Duplicate request",
    });
    const toastStore = useToastStore();
    const { wrapper } = await mountRequisitionDetail();

    await wrapper.findAll("button").find((button) => button.text().trim() === "Reject")!.trigger("click");
    const dialog = wrapper.find("dialog[open]");
    await dialog.find("#req-detail-reject-reason").setValue("Duplicate request");
    await dialog.find("form").trigger("submit");
    await flushPromises();

    expect(rejectSpy).toHaveBeenCalledWith("req-1", "Duplicate request");
    expect(wrapper.find("dialog[open]").exists()).toBe(false);
    expect(toastStore.toasts.some((toast) => toast.message === "Requisition rejected.")).toBe(true);
  });
});
