import { describe, it, expect, beforeEach, vi } from "vitest";
import { api } from "../client";
import { auditApi } from "./audit";
import { beneficiariesApi } from "./beneficiaries";
import { financeApi } from "./finance";
import { fundraisingApi } from "./fundraising";
import { inventoryApi } from "./inventory";
import { organizationsApi } from "./organizations";
import { procurementApi } from "./procurement";
import { programsApi } from "./programs";

describe("API Modules", () => {
  let getSpy: ReturnType<typeof vi.spyOn>;
  let postSpy: ReturnType<typeof vi.spyOn>;
  let putSpy: ReturnType<typeof vi.spyOn>;
  let patchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.restoreAllMocks();
    getSpy = vi.spyOn(api, "get").mockResolvedValue({});
    postSpy = vi.spyOn(api, "post").mockResolvedValue({});
    putSpy = vi.spyOn(api, "put").mockResolvedValue({});
    patchSpy = vi.spyOn(api, "patch").mockResolvedValue({});
  });

  it("wires auditApi routes", async () => {
    await auditApi.getEvents({ search: "login", outcome: "denied" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/audit/events/?search=login&outcome=denied");
  });

  it("wires organizationsApi routes", async () => {
    await organizationsApi.getCurrentOrganization();
    expect(getSpy).toHaveBeenCalledWith("/api/v1/organizations/current/");

    await organizationsApi.getBranches({ limit: 10 });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/organizations/branches/?limit=10");

    await organizationsApi.createBranch({ name: "West Hub", code: "WEST" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/organizations/branches/", {
      name: "West Hub",
      code: "WEST",
    });

    await organizationsApi.getDepartments({ search: "ops" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/organizations/departments/?search=ops");

    await organizationsApi.getDepartment("dept-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/organizations/departments/dept-1/");

    await organizationsApi.createDepartment({ name: "Logistics", code: "LOG" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/organizations/departments/", {
      name: "Logistics",
      code: "LOG",
    });

    await organizationsApi.getMembers({ role: "staff" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/organizations/members/?role=staff");

    await organizationsApi.addMember({ user_id: "u-1", role: "staff" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/organizations/members/", {
      user_id: "u-1",
      role: "staff",
    });

    await organizationsApi.activateMember("mem-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/organizations/members/mem-1/activate/", {});

    await organizationsApi.suspendMember("mem-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/organizations/members/mem-1/suspend/", {});

    await organizationsApi.revokeMember("mem-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/organizations/members/mem-1/revoke/", {});
  });

  it("wires programsApi routes", async () => {
    await programsApi.getPrograms({ search: "wash" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/programs/?search=wash");

    await programsApi.getProgram("prog-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/programs/prog-1/");

    await programsApi.createProgram({ name: "WASH", start_date: "2026-01-01" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/programs/", {
      name: "WASH",
      start_date: "2026-01-01",
    });

    await programsApi.updateProgram("prog-1", { name: "WASH v2" });
    expect(patchSpy).toHaveBeenCalledWith("/api/v1/programs/prog-1/", { name: "WASH v2" });

    await programsApi.getProjects({ program_id: "prog-1" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/programs/projects/?program_id=prog-1");

    await programsApi.getProject("proj-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/programs/projects/proj-1/");

    await programsApi.createProject({ program_id: "prog-1", name: "Borehole" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/programs/projects/", {
      program_id: "prog-1",
      name: "Borehole",
    });

    await programsApi.updateProject("proj-1", { name: "Borehole 2" });
    expect(patchSpy).toHaveBeenCalledWith("/api/v1/programs/projects/proj-1/", {
      name: "Borehole 2",
    });

    await programsApi.getProjectActivities({ project_id: "proj-1" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/programs/project-activities/?project_id=proj-1");

    await programsApi.getProjectActivity("act-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/programs/project-activities/act-1/");

    await programsApi.createProjectActivity({ project_id: "proj-1", name: "Survey" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/programs/project-activities/", {
      project_id: "proj-1",
      name: "Survey",
    });

    await programsApi.updateProjectActivity("act-1", { name: "Survey v2" });
    expect(patchSpy).toHaveBeenCalledWith("/api/v1/programs/project-activities/act-1/", {
      name: "Survey v2",
    });
  });

  it("wires beneficiariesApi routes", async () => {
    await beneficiariesApi.getBeneficiaries({ vulnerability_level: "high" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/beneficiaries/?vulnerability_level=high");

    await beneficiariesApi.getBeneficiary("ben-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/beneficiaries/ben-1/");

    await beneficiariesApi.registerBeneficiary({
      beneficiary_type: "individual",
      first_name: "Fatima",
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/beneficiaries/", {
      beneficiary_type: "individual",
      first_name: "Fatima",
    });

    await beneficiariesApi.updateBeneficiary("ben-1", { last_name: "Ali" });
    expect(patchSpy).toHaveBeenCalledWith("/api/v1/beneficiaries/ben-1/", { last_name: "Ali" });

    await beneficiariesApi.getDeliveries({ beneficiary_id: "ben-1" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/beneficiaries/deliveries/?beneficiary_id=ben-1");

    await beneficiariesApi.getDelivery("del-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/beneficiaries/deliveries/del-1/");

    await beneficiariesApi.recordDelivery({
      beneficiary_id: "ben-1",
      service_type: "food_assistance",
      delivery_date: "2026-03-01",
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/beneficiaries/deliveries/", {
      beneficiary_id: "ben-1",
      service_type: "food_assistance",
      delivery_date: "2026-03-01",
    });
  });

  it("wires fundraisingApi routes", async () => {
    await fundraisingApi.getDonors({ donor_type: "institutional" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/fundraising/donors/?donor_type=institutional");

    await fundraisingApi.getDonor("don-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/fundraising/donors/don-1/");

    await fundraisingApi.createDonor({ name: "Relief Fund", donor_type: "institutional" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/fundraising/donors/", {
      name: "Relief Fund",
      donor_type: "institutional",
    });

    await fundraisingApi.getGrants({ status: "active" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/fundraising/grants/?status=active");

    await fundraisingApi.getGrant("gr-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/fundraising/grants/gr-1/");

    await fundraisingApi.createGrant({
      donor_id: "don-1",
      title: "Health Grant",
      reference_code: "GR-2026-01",
      total_amount: "10000.00",
      currency: "USD",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/fundraising/grants/", {
      donor_id: "don-1",
      title: "Health Grant",
      reference_code: "GR-2026-01",
      total_amount: "10000.00",
      currency: "USD",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
    });

    await fundraisingApi.awardGrant("gr-1", "Signed");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/fundraising/grants/gr-1/award/", {
      notes: "Signed",
    });

    await fundraisingApi.activateGrant("gr-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/fundraising/grants/gr-1/activate/", {
      notes: "",
    });

    await fundraisingApi.closeGrant("gr-1", "Completed");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/fundraising/grants/gr-1/close/", {
      reason: "Completed",
    });

    await fundraisingApi.getDonations({ limit: 5 });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/fundraising/donations/?limit=5");

    await fundraisingApi.recordDonation({
      donor_id: "don-1",
      amount: "250.00",
      currency: "USD",
      received_at: "2026-03-01",
      payment_method: "bank_transfer",
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/fundraising/donations/", {
      donor_id: "don-1",
      amount: "250.00",
      currency: "USD",
      received_at: "2026-03-01",
      payment_method: "bank_transfer",
    });
  });

  it("wires financeApi routes including legacy currency string support", async () => {
    await financeApi.getGLAccounts({ account_type: "asset" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/gl-accounts/?account_type=asset");

    await financeApi.getGLAccount("acc-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/gl-accounts/acc-1/");

    await financeApi.createGLAccount({
      code: "1010",
      name: "Cash",
      account_type: "asset",
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/finance/gl-accounts/", {
      code: "1010",
      name: "Cash",
      account_type: "asset",
    });

    await financeApi.getJournalEntries({ status: "posted" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/journal-entries/?status=posted");

    await financeApi.getJournalEntry("je-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/journal-entries/je-1/");

    await financeApi.createJournalEntry({
      entry_date: "2026-03-01",
      memo: "Opening",
      lines: [],
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/finance/journal-entries/", {
      entry_date: "2026-03-01",
      memo: "Opening",
      lines: [],
    });

    await financeApi.postJournalEntry("je-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/finance/journal-entries/je-1/post/", {});

    await financeApi.reverseJournalEntry("je-1", "Error");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/finance/journal-entries/je-1/reverse/", {
      reason: "Error",
    });

    await financeApi.getTrialBalance("USD");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/trial-balance/?currency=USD");

    await financeApi.getTrialBalance("");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/trial-balance/");

    await financeApi.getTrialBalance({ fiscal_year: "2026", fiscal_period: 1, currency: "ETB" });
    expect(getSpy).toHaveBeenCalledWith(
      "/api/v1/finance/trial-balance/?fiscal_year=2026&fiscal_period=1&currency=ETB"
    );

    await financeApi.getFiscalPeriods();
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/fiscal-periods/");

    await financeApi.getLedgerIntegrity();
    expect(getSpy).toHaveBeenCalledWith("/api/v1/finance/ledger-integrity/");

    await financeApi.closeFiscalPeriod({ fiscal_year: "2026", fiscal_period: 1 });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/finance/fiscal-periods/close/", {
      fiscal_year: "2026",
      fiscal_period: 1,
    });

    await financeApi.reopenFiscalPeriod({ fiscal_year: "2026", fiscal_period: 1 });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/finance/fiscal-periods/reopen/", {
      fiscal_year: "2026",
      fiscal_period: 1,
    });
  });

  it("wires inventoryApi routes", async () => {
    await inventoryApi.getCategories({ limit: 50 });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/categories/?limit=50");

    await inventoryApi.createCategory({ name: "WASH", code: "WASH" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/inventory/categories/", {
      name: "WASH",
      code: "WASH",
    });

    await inventoryApi.getItems({ category_id: "cat-1" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/items/?category_id=cat-1");

    await inventoryApi.getItemDetail("item-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/items/item-1/");

    await inventoryApi.createItem({
      category_id: "cat-1",
      item_code: "WF-1",
      name: "Filter",
      unit_of_measure: "each",
      item_type: "consumable",
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/inventory/items/", {
      category_id: "cat-1",
      item_code: "WF-1",
      name: "Filter",
      unit_of_measure: "each",
      item_type: "consumable",
    });

    await inventoryApi.updateItem("item-1", { name: "Filter v2" });
    expect(putSpy).toHaveBeenCalledWith("/api/v1/inventory/items/item-1/", { name: "Filter v2" });

    await inventoryApi.createBatch("item-1", { batch_number: "B-001" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/inventory/items/item-1/batches/", {
      batch_number: "B-001",
    });

    await inventoryApi.getWarehouses({ limit: 25 });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/warehouses/?limit=25");

    await inventoryApi.getWarehouseDetail("wh-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/warehouses/wh-1/");

    await inventoryApi.createWarehouse({
      name: "Main Depot",
      code: "WH-1",
      warehouse_type: "regional_hub",
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/inventory/warehouses/", {
      name: "Main Depot",
      code: "WH-1",
      warehouse_type: "regional_hub",
    });

    await inventoryApi.updateWarehouse("wh-1", { name: "Main Depot 2" });
    expect(putSpy).toHaveBeenCalledWith("/api/v1/inventory/warehouses/wh-1/", {
      name: "Main Depot 2",
    });

    await inventoryApi.createLocation("wh-1", { name: "Rack A", code: "A1" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/inventory/warehouses/wh-1/locations/", {
      name: "Rack A",
      code: "A1",
    });

    await inventoryApi.getBalances({ warehouse_id: "wh-1" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/balances/?warehouse_id=wh-1");

    await inventoryApi.getReconciliation({ warehouse_id: "wh-1" });
    expect(getSpy).toHaveBeenCalledWith(
      "/api/v1/inventory/balances/reconciliation/?warehouse_id=wh-1"
    );

    await inventoryApi.getAlerts({ warehouse_id: "wh-1" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/alerts/?warehouse_id=wh-1");

    await inventoryApi.getLedgerEntries({ transaction_type: "transfer" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/ledger/?transaction_type=transfer");

    await inventoryApi.getTransactionDetail("txn-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/transactions/txn-1/");

    await inventoryApi.postMovement("receipt-opening", {
      warehouse_id: "wh-1",
      transaction_date: "2026-03-01",
      lines: [{ item_id: "item-1", quantity: "10", unit_cost: "5" }],
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/inventory/transactions/receipt-opening/", {
      warehouse_id: "wh-1",
      transaction_date: "2026-03-01",
      lines: [{ item_id: "item-1", quantity: "10", unit_cost: "5" }],
    });

    await inventoryApi.getPendingGrns({ limit: 10 });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/inventory/pending-grns/?limit=10");

    await inventoryApi.postGrnIntake({
      goods_receipt_id: "grn-1",
      warehouse_id: "wh-1",
      transaction_date: "2026-03-01",
      lines: [],
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/inventory/transactions/receive-purchase/", {
      goods_receipt_id: "grn-1",
      warehouse_id: "wh-1",
      transaction_date: "2026-03-01",
      lines: [],
    });
  });

  it("wires procurementApi routes", async () => {
    await procurementApi.getVendors({ is_active: true });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/vendors/?is_active=true");

    await procurementApi.getVendor("v-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/vendors/v-1/");

    await procurementApi.createVendor({ name: "Vendor", vendor_type: "goods" });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/vendors/", {
      name: "Vendor",
      vendor_type: "goods",
    });

    await procurementApi.updateVendor("v-1", { name: "Vendor 2", vendor_type: "goods" });
    expect(putSpy).toHaveBeenCalledWith("/api/v1/procurement/vendors/v-1/", {
      name: "Vendor 2",
      vendor_type: "goods",
    });

    await procurementApi.deactivateVendor("v-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/vendors/v-1/deactivate/", {
      reason: "Deactivated by administrator",
    });

    await procurementApi.getRequisitions({ authorization_status: "draft" });
    expect(getSpy).toHaveBeenCalledWith(
      "/api/v1/procurement/requisitions/?authorization_status=draft"
    );

    await procurementApi.getRequisition("req-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/req-1/");

    await procurementApi.createRequisition({
      title: "Supplies",
      currency: "USD",
      items: [],
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/", {
      title: "Supplies",
      currency: "USD",
      items: [],
    });

    await procurementApi.updateRequisition("req-1", {
      title: "Supplies v2",
      currency: "USD",
      items: [],
    });
    expect(putSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/req-1/", {
      title: "Supplies v2",
      currency: "USD",
      items: [],
    });

    await procurementApi.submitRequisition("req-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/req-1/submit/", {});

    await procurementApi.approveRequisition("req-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/req-1/approve/", {});

    await procurementApi.rejectRequisition("req-1", "Over budget");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/req-1/reject/", {
      rejection_reason: "Over budget",
    });

    await procurementApi.returnRequisition("req-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/req-1/return/", {});

    await procurementApi.getRequisitionFulfillment("req-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/requisitions/req-1/fulfillment/");

    await procurementApi.getOrders({ status: "issued" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/?status=issued");

    await procurementApi.getOrder("po-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/po-1/");

    await procurementApi.createOrder({
      vendor_id: "v-1",
      currency: "USD",
      items: [],
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/", {
      vendor_id: "v-1",
      currency: "USD",
      items: [],
    });

    await procurementApi.updateOrder("po-1", {
      vendor_id: "v-1",
      currency: "USD",
      items: [],
    });
    expect(putSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/po-1/", {
      vendor_id: "v-1",
      currency: "USD",
      items: [],
    });

    await procurementApi.issueOrder("po-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/po-1/issue/", {});

    await procurementApi.cancelOrder("po-1", "Cancelled");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/po-1/cancel/", {
      cancellation_reason: "Cancelled",
    });

    await procurementApi.closeOrder("po-1");
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/po-1/close/", {});

    await procurementApi.getOrderDeliveryPosition("po-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/orders/po-1/delivery-position/");

    await procurementApi.getGoodsReceipts({ inspection_state: "inspected" });
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/receipts/?inspection_state=inspected");

    await procurementApi.getGoodsReceipt("grn-1");
    expect(getSpy).toHaveBeenCalledWith("/api/v1/procurement/receipts/grn-1/");

    await procurementApi.createGoodsReceipt({
      purchase_order_id: "po-1",
      received_date: "2026-03-01",
      items: [],
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/receipts/", {
      purchase_order_id: "po-1",
      received_date: "2026-03-01",
      items: [],
    });

    await procurementApi.inspectGoodsReceipt("grn-1", {
      inspections: [{ grn_item_id: "ri-1", quantity_accepted: "5", quantity_rejected: "0" }],
    });
    expect(postSpy).toHaveBeenCalledWith("/api/v1/procurement/receipts/grn-1/inspect/", {
      inspections: [{ grn_item_id: "ri-1", quantity_accepted: "5", quantity_rejected: "0" }],
    });
  });
});
