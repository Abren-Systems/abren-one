import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.locator("input#username").fill(username);
  await page.locator("input#password").fill(password);
  await page.locator("button.login-btn").click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await expect(page.locator(".page-title")).toHaveText("Overview");
}

async function loginAsE2eAdmin(page: Page) {
  await loginAs(page, "e2e_admin", "E2ePass123!");
}

/**
 * Selects an active organization from the header switcher.
 *
 * Switching tenants triggers `window.location.reload()` (AppHeader.vue), so we
 * must wait for that reload to settle before the test navigates again. Otherwise
 * the next `page.goto()` races the in-flight reload and intermittently fails with
 * `net::ERR_ABORTED`.
 */
async function selectOrg(page: Page, label: string) {
  const select = page.locator("select#org-select");
  await expect(select).toBeVisible();
  const reloaded = page.waitForEvent("load", { timeout: 5000 }).catch(() => undefined);
  await select.selectOption({ label });
  await reloaded;
  await page.waitForLoadState("networkidle");
}

type CreateOutcome = "created" | "existing";

/**
 * Submits an open create form and treats a duplicate/unique domain error as
 * success. Playwright retries re-run a test against the same live database, so a
 * record already created by a previous attempt must not hard-fail the retry —
 * this keeps creation idempotent. Returns "created" when a new record was
 * persisted, or "existing" when the record was already present (the modal is
 * dismissed either way).
 */
async function submitCreateForm(
  page: Page,
  submitText: string,
  duplicatePattern: RegExp = /already exists|already been taken|must be unique|duplicate/i
): Promise<CreateOutcome> {
  const modal = page.locator("dialog[open]");
  await modal.locator("button", { hasText: submitText }).first().click();

  let outcome: CreateOutcome = "existing";
  await expect
    .poll(
      async () => {
        if (!(await modal.isVisible())) {
          outcome = "created";
          return "settled";
        }
        if (await modal.getByText(duplicatePattern).count()) {
          outcome = "existing";
          return "settled";
        }
        return "pending";
      },
      { timeout: 15_000, message: `waiting for "${submitText}" to persist or report a duplicate` }
    )
    .toBe("settled");

  if (outcome === "existing") {
    await modal
      .locator("button[aria-label='Close dialog'], button:has-text('Cancel'), button:has-text('Close')")
      .first()
      .click();
    await expect(modal).not.toBeVisible();
  }
  return outcome;
}

test.describe("Live Backend E2E Smoke Suite", () => {
  test("authenticates via session+CSRF, switches tenant header, and logs out", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/.*\/login/);

    await loginAsE2eAdmin(page);

    const orgSelect = page.locator("select#org-select");
    await expect(orgSelect).toContainText("Al Makhtum (owner)");
    await expect(orgSelect).toContainText("Sahel Health Network (owner)");

    // Select Al Makhtum explicitly (ensure known starting tenant)
    await selectOrg(page, "Al Makhtum (owner)");
    await expect(page.locator(".metric-val").first()).toHaveText("28");

    // Switching tenant updates X-Organization-ID and reloads real server KPI counts
    await selectOrg(page, "Sahel Health Network (owner)");
    await expect(page.locator(".metric-val").first()).toHaveText("1");

    // Switch back to Al Makhtum
    await selectOrg(page, "Al Makhtum (owner)");
    await expect(page.locator(".metric-val").first()).toHaveText("28");

    // Logout terminates server session cleanly
    await page.locator("button:has-text('Log Out')").click();
    await expect(page).toHaveURL(/.*\/login/);
    await page.goto("/");
    await expect(page).toHaveURL(/.*\/login/);
  });

  test("paginates, searches, creates, and persists programs against live DRF API", async ({ page }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    await page.goto("/programs");
    await expect(page.locator(".page-title")).toHaveText("Programs");

    // Page 1: 25 of 28 seeded programs
    await expect(page.locator("tbody tr")).toHaveCount(25);
    await expect(page.locator("nav[aria-label='Pagination']")).toContainText("Showing 1–25 of 28");

    // Page 2 via server offset pagination (?limit=25&offset=25)
    await page.locator("button[aria-label='Next page']").click();
    await expect(page.locator("tbody tr")).toHaveCount(3);
    await expect(page.locator("nav[aria-label='Pagination']")).toContainText("Showing 26–28 of 28");

    // Debounced server-side ?search= filter
    const searchInput = page.locator("input[placeholder*='Search programs']");
    await searchInput.fill("Clean Water");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody tr").first()).toContainText("Clean Water Access Initiative");

    // Create a new program (POST /api/v1/programs/ with CSRF + X-Organization-ID)
    await searchInput.fill("");
    await page.locator("button:has-text('+ New Program')").first().click();
    const modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#prog-name").fill("WASH Emergency Response");
    await page.locator("textarea#prog-desc").fill("Live E2E borehole & sanitation program");
    await page.locator("input#prog-start").fill("2026-03-01");
    await page.locator("input#prog-end").fill("2026-09-30");
    const programOutcome = await submitCreateForm(page, "Create Program");
    if (programOutcome === "created") {
      await expect(page.locator(".toast--success")).toContainText(
        'Program "WASH Emergency Response" created successfully.'
      );
    }

    // Reload browser and verify database persistence
    await page.reload();
    await page.locator("input[placeholder*='Search programs']").fill("WASH Emergency Response");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody tr").first()).toContainText("WASH Emergency Response");

    // Edit the created program via PATCH /api/v1/programs/{id}/ and verify persistence
    await page.locator("tbody tr").first().locator("button:has-text('Edit')").click();
    const editModal = page.locator("dialog[open]");
    await expect(editModal).toBeVisible();
    await editModal.locator("select#edit-prog-status").selectOption("active");
    await editModal.locator("textarea#edit-prog-desc").fill("Updated WASH sanitation operations");
    await editModal.locator("button:has-text('Save Changes')").click();

    await expect(editModal).not.toBeVisible();
    await expect(page.locator(".toast--success")).toContainText("Program updated successfully.");

    await page.reload();
    await page.locator("input[placeholder*='Search programs']").fill("WASH Emergency Response");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody tr").first()).toContainText(/active/i);
  });

  test("creates a GL account, surfaces real 400 error on duplicate code, and persists", async ({ page }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    await page.goto("/finance");
    await expect(page.locator(".page-title")).toHaveText("Accounts");

    // Create first account
    await page.locator("button:has-text('+ New Account')").first().click();
    let modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#acc-code").fill("1010");
    await page.locator("select#acc-type").selectOption("asset");
    await page.locator("input#acc-name").fill("Cash and Bank Balances");
    const accountOutcome = await submitCreateForm(page, "Create Account");
    if (accountOutcome === "created") {
      await expect(page.locator(".toast--success")).toContainText("Account 1010 created successfully.");
    }
    await expect(page.locator("table")).toContainText("Cash and Bank Balances");

    // Submitting duplicate code surfaces real backend domain error in modal
    await page.locator("button:has-text('+ New Account')").first().click();
    modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#acc-code").fill("1010");
    await page.locator("select#acc-type").selectOption("asset");
    await page.locator("input#acc-name").fill("Duplicate Cash Account");
    await modal.locator("button:has-text('Create Account')").click();

    await expect(modal).toBeVisible();
    await expect(modal).toContainText(/already exists/i);
    await modal.locator("button[aria-label='Close dialog']").click();
    await expect(modal).not.toBeVisible();

    await page.reload();
    await expect(page.locator("table")).toContainText("Cash and Bank Balances");
  });

  test("displays tenant-scoped audit trail events and inspects metadata", async ({ page }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    await page.goto("/organizations/audit");
    await expect(page.locator(".page-title")).toHaveText("Audit Log");
    await expect(page.locator("table")).toContainText("program.created");

    await page.locator("input[placeholder*='Search by action']").fill("program.created");
    await expect(page.locator("tbody tr").first()).toContainText("program.created");

    await page.locator("tbody tr").first().locator("button:has-text('Inspect')").click();
    const modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("Audit Event Details");
    await expect(modal).toContainText("Correlation ID");
    await modal.locator("button.btn-secondary:has-text('Close')").click();
    await expect(modal).not.toBeVisible();
  });

  test("enforces role-based UI gating for staff, renders 404 route, and records denied security events", async ({ page }) => {
    await loginAs(page, "e2e_staff", "E2ePass123!");

    // Staff cannot see Audit Log in sidebar navigation
    await expect(page.locator("nav a[href='/organizations/audit']")).toHaveCount(0);

    // Staff sees seeded draft journal entry but cannot see admin-only Post action
    await page.goto("/finance/journal");
    const draftRow = page.locator("tbody tr", { hasText: "Seeded Draft Grant Receipt" });
    await expect(draftRow).toHaveCount(1);
    await expect(draftRow.locator("button:has-text('Post')")).toHaveCount(0);

    // Staff cannot see admin-only stock adjustment or write-off controls in Record Movement menu
    await page.goto("/inventory/movements");
    await expect(page.locator(".page-title")).toHaveText("Movements");
    await page.locator("button:has-text('+ Record Movement')").click();
    await expect(page.locator("div[role='menu']")).toBeVisible();
    await expect(page.locator("div[role='menu'] button:has-text('Issue Supplies')")).toHaveCount(1);
    await expect(page.locator("div[role='menu'] button:has-text('Count Adjust')")).toHaveCount(0);
    await expect(page.locator("div[role='menu'] button:has-text('Write-Off')")).toHaveCount(0);

    // Direct navigation to Audit Log shows Restricted Access UI guard
    await page.goto("/organizations/audit");
    await expect(page.locator(".page-title")).toHaveText("Audit Log");
    await expect(page.locator(".empty-state-title")).toHaveText("Restricted Access");

    // Unknown SPA path renders the catch-all NotFoundView
    await page.goto("/unknown-module/missing-view");
    await expect(page.locator(".empty-state-title")).toHaveText("Page Not Found");
    await expect(page.locator("a:has-text('Go to Dashboard')")).toBeVisible();

    // Direct unauthorized API request as staff is rejected 403 and logged as a security event
    const apiStatus = await page.evaluate(async () => {
      const orgId = window.localStorage.getItem("abren_active_org_id") || "";
      const response = await fetch("/api/v1/audit/events/", {
        headers: { "X-Organization-ID": orgId },
        credentials: "same-origin",
      });
      return response.status;
    });
    expect(apiStatus).toBe(403);

    // Log out and sign in as admin to confirm admin controls & security denial audit entry
    await page.locator("button:has-text('Log Out')").click();
    await expect(page).toHaveURL(/.*\/login/);
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    await page.goto("/finance/journal");
    const adminDraftRow = page.locator("tbody tr", { hasText: "Seeded Draft Grant Receipt" });
    await expect(adminDraftRow.locator("button:has-text('Post')")).toHaveCount(1);

    // Open JournalEntryDetailView from row link and inspect balanced GL lines
    await adminDraftRow.locator("a").click();
    await expect(page).toHaveURL(/\/finance\/journal\/[0-9a-f-]+$/);
    await expect(page.locator("tbody")).toContainText("Seeded Operating Bank");
    await expect(page.locator("tbody")).toContainText("Seeded Grant Revenue");
    await expect(page.locator("tfoot")).toContainText("2500.00");

    await page.goto("/inventory/movements");
    await page.locator("button:has-text('+ Record Movement')").click();
    await expect(page.locator("div[role='menu'] button:has-text('Count Adjust')")).toHaveCount(1);
    await expect(page.locator("div[role='menu'] button:has-text('Write-Off')")).toHaveCount(1);

    await page.goto("/organizations/audit");
    await page.locator("input[placeholder*='Search by action']").fill("security.authorization.denied");
    await expect(page.locator("tbody tr").first()).toContainText("security.authorization.denied");
    await expect(page.locator("tbody tr").first()).toContainText("e2e_staff");
  });

  test("registers, edits, delivers aid to, and inspects beneficiary service deliveries", async ({ page }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    await page.goto("/beneficiaries");
    await expect(page.locator(".page-title")).toHaveText("Profiles");

    await page.locator("button:has-text('+ New Beneficiary')").click();
    let modal = page.locator("dialog[open]");
    await modal.locator("input#first-name").fill("Amina");
    await modal.locator("input#last-name").fill("Yusuf");
    await modal.locator("input#id-number").fill("ID-LIVE-100");
    await submitCreateForm(page, "Save Beneficiary");
    await expect(page.locator("tbody tr", { hasText: "Amina Yusuf" })).toHaveCount(1);

    // Edit beneficiary profile via PATCH /api/v1/beneficiaries/{id}/
    await page.locator("tbody tr", { hasText: "Amina Yusuf" }).locator("button:has-text('Edit')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select#edit-ben-vuln").selectOption("critical");
    await modal.locator("input#edit-ben-phone").fill("+251 91 999 0000");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();
    await expect(
      page.locator(".toast--success", { hasText: "Beneficiary profile updated successfully." })
    ).toBeVisible();

    // Navigate to BeneficiaryDetailView and record service delivery
    await page.locator("tbody tr", { hasText: "Amina Yusuf" }).locator("a").click();
    await expect(page).toHaveURL(/\/beneficiaries\/[0-9a-f-]+$/);
    await expect(page.locator("main")).toContainText("+251 91 999 0000");

    await page.locator("button:has-text('Record Delivery')").first().click();
    modal = page.locator("dialog[open]");
    await modal.locator("input#del-qty").fill("15");
    await modal.locator("input#del-unit").fill("kits");
    await modal.locator("button[type='submit']").click();
    await expect(modal).not.toBeVisible();

    await page.locator("button", { hasText: "Deliveries" }).click();
    await expect(page.locator("tbody")).toContainText("15");
    await expect(page.locator("tbody")).toContainText("kits");

    // Inspect service delivery detail modal via GET /api/v1/beneficiaries/deliveries/{id}/
    await page.goto("/beneficiaries/deliveries");
    await page.locator("tbody tr", { hasText: "Amina Yusuf" }).first().click();
    modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("Amina Yusuf");
    await expect(modal).toContainText(/15(\.00)?\s*kits/);
    await modal.locator("button:has-text('Close')").click();
  });

  test("manages fundraising donor detail, grant lifecycle, and unrestricted donation", async ({ page }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    await page.goto("/fundraising");
    await page.locator("button:has-text('+ New Donor')").click();
    let modal = page.locator("dialog[open]");
    await modal.locator("input#donor-name").fill("Horn Relief Foundation");
    await modal.locator("select#donor-type").selectOption("foundation");
    await modal.locator("input#donor-email").fill("info@hornrelief.org");
    await submitCreateForm(page, "Add Donor");

    await page.locator("tbody tr", { hasText: "Horn Relief Foundation" }).locator("a").click();
    await expect(page).toHaveURL(/\/fundraising\/donors\/[0-9a-f-]+$/);
    await expect(page.locator("main")).toContainText("info@hornrelief.org");

    await page.goto("/fundraising/grants");
    await page.locator("button:has-text('+ New Grant')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select#grant-donor").selectOption({ label: "Horn Relief Foundation (foundation)" });
    await modal.locator("input#grant-title").fill("Water Resilience 2026");
    await modal.locator("input#grant-ref").fill("GR-LIVE-01");
    await modal.locator("input#grant-amount").fill("100000");
    await modal.locator("input#grant-start").fill("2026-01-01");
    await modal.locator("input#grant-end").fill("2026-12-31");
    await submitCreateForm(page, "Create Grant");

    const grantRow = page.locator("tbody tr", { hasText: "GR-LIVE-01" });
    await grantRow.locator("button:has-text('Award')").click();
    await expect(grantRow.locator("button:has-text('Activate')")).toBeVisible();
    await grantRow.locator("button:has-text('Activate')").click();
    await expect(grantRow).toContainText(/active/i);

    await page.goto("/fundraising/donations");
    await page.locator("button:has-text('+ Record Donation')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select#don-donor").selectOption({ label: "Horn Relief Foundation (foundation)" });
    await modal.locator("input#don-amount").fill("5000");
    await submitCreateForm(page, "Record Donation");

    // Confirm linked grants & donations appear inside DonorDetailView tabs
    await page.goto("/fundraising");
    await page.locator("tbody tr", { hasText: "Horn Relief Foundation" }).locator("a").click();
    await page.locator("button", { hasText: "Grants" }).click();
    await expect(page.locator("tbody")).toContainText("Water Resilience 2026");
    await page.locator("button", { hasText: "Donations" }).click();
    await expect(page.locator("tbody")).toContainText("5000.00");
  });

  test("runs procurement-to-inventory workflow with PUT edits, org profile, and account inspect", async ({ page }) => {
    test.setTimeout(60000);
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    // 1. Organization profile & GL account detail inspection
    await page.goto("/organizations");
    await expect(page.locator("main")).toContainText("al-makhtum");

    await page.goto("/finance");
    await page.locator("tbody tr", { hasText: "Seeded Operating Bank" }).click();
    let modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("1090 · Seeded Operating Bank");
    await modal.locator("button:has-text('Close')").click();

    // 2. Inventory category, item + edit, and warehouse + edit
    await page.goto("/inventory/items");
    await page.locator("button:has-text('+ Category')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input").nth(0).fill("WASH Supplies");
    await modal.locator("input").nth(1).fill("WASH");
    await submitCreateForm(page, "Create Category");

    await page.locator("button:has-text('+ New Item')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").first().selectOption({ label: "WASH Supplies (WASH)" });
    await modal.locator("input").nth(0).fill("WF-01");
    await modal.locator("input").nth(1).fill("Water Filter Unit");
    await submitCreateForm(page, "Create Item");

    await page.locator("tbody tr", { hasText: "WF-01" }).locator("button:has-text('Edit')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input[type='number']").first().fill("15.00");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();
    await expect(page.locator("tbody tr", { hasText: "WF-01" })).toContainText("15.00");

    await page.goto("/inventory/warehouses");
    await page.locator("button:has-text('+ New Warehouse')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input").nth(0).fill("Dolo Regional Depot");
    await modal.locator("input").nth(1).fill("WH-DOLO");
    await submitCreateForm(page, "Create Warehouse");

    await page.locator("button:has-text('Edit')").first().click();
    modal = page.locator("dialog[open]");
    await modal.locator("input").nth(0).fill("Dolo Main Depot");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();
    await expect(page.locator("main")).toContainText("Dolo Main Depot");

    // 3. Segregation of duties: e2e_staff creates, edits, and submits requisition
    await page.locator("button:has-text('Log Out')").click();
    await expect(page).toHaveURL(/.*\/login/);
    await loginAs(page, "e2e_staff", "E2ePass123!");

    await page.goto("/procurement");
    await page.locator("button:has-text('+ New Requisition')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input").nth(0).fill("Filter Procurement Req");
    await modal.locator("input[placeholder='Item description']").fill("Water Filter Unit");
    await modal.locator("input[placeholder='Qty']").fill("10");
    await modal.locator("input[placeholder='Est. Price']").fill("120");
    await submitCreateForm(page, "Create Requisition");

    const reqRow = page.locator("tbody tr", { hasText: "Filter Procurement Req" });
    await reqRow.locator("button:has-text('Edit')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input").nth(0).fill("Filter Procurement Req Rev2");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();

    const updatedReqRow = page.locator("tbody tr", { hasText: "Filter Procurement Req Rev2" });
    await updatedReqRow.locator("button:has-text('Submit')").click();
    await expect(updatedReqRow).toContainText(/submitted/i);

    // Log back in as e2e_admin to approve, manage vendor/PO/GRN/inspection, and post stock intake
    await page.locator("button:has-text('Log Out')").click();
    await expect(page).toHaveURL(/.*\/login/);
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    await page.goto("/procurement/vendors");
    await page.locator("button:has-text('+ New Vendor')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input").nth(0).fill("Sahel Logistics Ltd");
    await submitCreateForm(page, "Save Vendor");

    await page.locator("tbody tr", { hasText: "Sahel Logistics Ltd" }).locator("button:has-text('Edit')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(1).selectOption("verified");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();

    await page.goto("/procurement");
    const adminReqRow = page.locator("tbody tr", { hasText: "Filter Procurement Req Rev2" });
    await expect(adminReqRow.locator("button:has-text('Approve')")).toBeVisible();
    await adminReqRow.locator("button:has-text('Approve')").click();
    await expect(adminReqRow).toContainText(/approved/i);

    await page.goto("/procurement/orders");
    await page.locator("button:has-text('+ New Order')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(0).selectOption({ label: "Sahel Logistics Ltd (ETB)" });
    await modal.locator("select").nth(1).selectOption({ index: 1 });
    await modal.locator("input[placeholder='Description']").fill("Water Filter Unit");
    await modal.locator("input[placeholder='Qty']").fill("10");
    await modal.locator("input[placeholder='Unit Price']").fill("120");
    await submitCreateForm(page, "Save Draft Order");

    const poRow = page.locator("tbody tr", { hasText: "Sahel Logistics Ltd" });
    const poNumber = (await poRow.locator("td").nth(0).innerText()).trim();
    await poRow.locator("button:has-text('Edit')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input[placeholder='Warehouse / Branch Address']").fill("Dolo Depot Gate 2");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();

    await poRow.locator("button:has-text('Issue')").click();
    await expect(poRow.locator("button:has-text('Receive Delivery')")).toBeVisible();
    await poRow.locator("button:has-text('Receive Delivery')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("button:has-text('Save Goods Receipt')").click();
    await expect(page).toHaveURL(/\/procurement\/receipts/);

    await page
      .locator("tbody tr", { hasText: poNumber })
      .locator("button:has-text('Inspect & Reconcile')")
      .click();
    modal = page.locator("dialog[open]");
    await modal.locator("button:has-text('Finalize Inspection')").click();
    await expect(modal).not.toBeVisible();

    // 4. Intake inspected GRN into Inventory Movements
    await page.goto("/inventory/movements");
    await page.locator("button:has-text('+ Record Movement')").click();
    await page.locator("div[role='menu'] button:has-text('Receive Purchase (GRN)')").click();
    modal = page.locator("dialog[open]");
    await expect(modal.locator("select").nth(0)).toContainText(poNumber);
    await modal.locator("select").nth(0).selectOption({ index: 1 });
    await modal.locator("select").nth(1).selectOption({ label: "Dolo Main Depot (WH-DOLO)" });
    await modal.locator("select").nth(2).selectOption({ label: "Water Filter Unit (WF-01)" });
    await modal.locator("button:has-text('Post Stock Receipt')").click();
    await expect(modal).not.toBeVisible();
    await expect(page.locator("tbody")).toContainText("Water Filter Unit");
  });

  test("posts and reverses a double-entry journal entry and verifies balanced trial balance", async ({
    page,
  }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    // Ensure a counterpart expense GL account exists alongside 1010 Cash and Bank Balances
    await page.goto("/finance");
    await page.locator("button:has-text('+ New Account')").first().click();
    let modal = page.locator("dialog[open]");
    await page.locator("input#acc-code").fill("5010");
    await page.locator("select#acc-type").selectOption("expense");
    await page.locator("input#acc-name").fill("Emergency Field Supplies");
    await submitCreateForm(page, "Create Account");

    // Record an unposted draft journal entry so detail-view Post + Reverse workflow is exercised
    await page.goto("/finance/journal");
    await page.locator("button:has-text('+ Record Entry')").first().click();
    modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#je-memo").fill("Emergency Supply Allocation");
    const legRows = modal.locator(".line-row");
    await legRows.nth(0).locator("select").selectOption({ label: "5010 - Emergency Field Supplies (expense)" });
    await legRows.nth(0).locator("input[placeholder='Debit']").fill("500");
    await legRows.nth(1).locator("select").selectOption({ label: "1010 - Cash and Bank Balances (asset)" });
    await legRows.nth(1).locator("input[placeholder='Credit']").fill("500");
    await modal.locator("input[type='checkbox']").uncheck();

    await expect(modal).toContainText("Balanced");
    await modal.locator("button:has-text('Record Entry')").click();
    await expect(modal).not.toBeVisible();

    const jeRow = page.locator("tbody tr", { hasText: "Emergency Supply Allocation" });
    await expect(jeRow).toContainText(/draft/i);
    await jeRow.locator("a").click();
    await expect(page).toHaveURL(/\/finance\/journal\/.+/);
    const entryUrl = page.url();

    await expect(page.locator("main")).toContainText("500.00");
    await page.locator("button:has-text('Post to Ledger')").click();
    await expect(page.locator("button:has-text('Reverse Entry')")).toBeVisible();

    // Verify balanced Trial Balance with both accounts reflected and run live ledger integrity check
    await page.goto("/finance/trial-balance");
    await expect(page.locator("main")).toContainText("Balanced");
    await expect(page.locator("tbody")).toContainText("5010");
    await expect(page.locator("tbody")).toContainText("1010");
    await page.locator("button:has-text('Verify Ledger')").click();
    const integrityPanel = page.locator("[aria-label='Ledger integrity report']");
    await expect(integrityPanel).toContainText("Healthy");
    await integrityPanel.locator("button[aria-label='Dismiss ledger integrity report']").click();
    await expect(integrityPanel).not.toBeVisible();

    // Filter Trial Balance by period & currency, then reset
    const periodSelect = page.locator("select[aria-label='Filter trial balance by fiscal period']");
    const firstPeriodValue = await periodSelect.locator("option").nth(1).getAttribute("value");
    if (!firstPeriodValue) throw new Error("Expected at least one fiscal period option");
    await periodSelect.selectOption(firstPeriodValue);
    await page.locator("select[aria-label='Filter trial balance by currency']").selectOption("USD");
    await expect(page.locator("main")).toContainText("Balanced");
    await page.locator("button:has-text('Reset')").click();

    // Reverse the posted entry from detail view and re-verify balanced Trial Balance
    await page.goto(entryUrl);
    await page.locator("button:has-text('Reverse Entry')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("textarea#rev-reason").fill("Duplicate allocation voucher");
    await modal.locator("button:has-text('Confirm Reversal')").click();
    await expect(modal).not.toBeVisible();
    await expect(page.locator("main")).toContainText(/reversed/i);

    await page.goto("/finance/trial-balance");
    await expect(page.locator("main")).toContainText("Balanced");

    // Manage fiscal periods: close Period 1, verify Closed state, then reopen cleanly
    await page.goto("/finance/fiscal-periods");
    await expect(page.locator(".page-title")).toHaveText("Fiscal Periods");
    const period1Row = page.locator("tbody tr", { hasText: "Period 1" }).first();
    await expect(period1Row).toContainText("Open");
    await period1Row.locator("button:has-text('Close Period')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("button:has-text('Confirm Close')").click();
    await expect(modal).not.toBeVisible();
    await expect(period1Row).toContainText("Closed");
    await expect(period1Row.locator("button:has-text('Reopen Period')")).toBeVisible();

    await period1Row.locator("button:has-text('Reopen Period')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("button:has-text('Confirm Reopen')").click();
    await expect(modal).not.toBeVisible();
    await expect(period1Row).toContainText("Open");
  });

  test("records direct stock movements across warehouses and verifies balances", async ({
    page,
  }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    // Create a second warehouse for inter-warehouse stock transfer
    await page.goto("/inventory/warehouses");
    await page.locator("button:has-text('+ New Warehouse')").click();
    let modal = page.locator("dialog[open]");
    await modal.locator("input").nth(0).fill("East Field Hub");
    await modal.locator("input").nth(1).fill("WH-EAST");
    await submitCreateForm(page, "Create Warehouse");
    await expect(page.locator("main")).toContainText("East Field Hub");

    // 1. Opening Stock into WH-EAST (+50 units)
    await page.goto("/inventory/movements");
    await page.locator("button:has-text('+ Record Movement')").click();
    await page.locator("div[role='menu'] button:has-text('Opening Stock')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(0).selectOption({ label: "East Field Hub (WH-EAST)" });
    await modal.locator("select").nth(1).selectOption({ label: "Water Filter Unit (WF-01)" });
    await modal.locator("input[placeholder='Quantity']").fill("50");
    await modal.locator("input[placeholder='Unit Cost ($)']").fill("45");
    await modal.locator("button:has-text('Post to Ledger')").click();
    await expect(modal).not.toBeVisible();

    // 2. Inter-Warehouse Transfer WH-DOLO -> WH-EAST (4 units)
    await page.locator("button:has-text('+ Record Movement')").click();
    await page.locator("div[role='menu'] button:has-text('Transfer Stock')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(0).selectOption({ label: "Dolo Main Depot (WH-DOLO)" });
    await modal.locator("select").nth(1).selectOption({ label: "East Field Hub (WH-EAST)" });
    await modal.locator("select").nth(2).selectOption({ label: "Water Filter Unit (WF-01)" });
    await modal.locator("input[placeholder='Quantity']").fill("4");
    await modal.locator("button:has-text('Post to Ledger')").click();
    await expect(modal).not.toBeVisible();

    // 3. Direct Supply Issuance from WH-DOLO (2 units)
    await page.locator("button:has-text('+ Record Movement')").click();
    await page.locator("div[role='menu'] button:has-text('Issue Supplies')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(0).selectOption({ label: "Dolo Main Depot (WH-DOLO)" });
    await modal.locator("input[placeholder='e.g. Ward 4 Clinic Staff']").fill("Dolo Health Post");
    await modal.locator("select").nth(1).selectOption({ label: "Water Filter Unit (WF-01)" });
    await modal.locator("input[placeholder='Quantity']").fill("2");
    await modal.locator("button:has-text('Post to Ledger')").click();
    await expect(modal).not.toBeVisible();

    // 4. Physical Count Adjustment on WH-DOLO (counted 3 units)
    await page.locator("button:has-text('+ Record Movement')").click();
    await page.locator("div[role='menu'] button:has-text('Count Adjust')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(0).selectOption({ label: "Dolo Main Depot (WH-DOLO)" });
    await modal
      .locator("input[placeholder='Reason for discrepancy or write-off']")
      .fill("Cycle count verification");
    await modal.locator("select").nth(1).selectOption({ label: "Water Filter Unit (WF-01)" });
    await modal.locator("input[placeholder='Counted Qty']").fill("3");
    await modal.locator("button:has-text('Post to Ledger')").click();
    await expect(modal).not.toBeVisible();

    await expect(page.locator("tbody")).toContainText("WH-EAST");
    await expect(page.locator("tbody")).toContainText("WH-DOLO");

    // Verify resulting balances on /inventory and trigger ledger reconciliation
    await page.goto("/inventory");
    await expect(page.locator("tbody tr", { hasText: "East Field Hub" })).toContainText("54.00");
    await expect(page.locator("tbody tr", { hasText: "Dolo Main Depot" })).toContainText("3.00");
    await page.locator("button:has-text('Reconcile Ledger')").click();
    await expect(page.locator(".toast--error")).toHaveCount(0);
  });

  test("manages organization branches, departments, members, and program hierarchy", async ({
    page,
  }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    // 1. Branches: create operational branch under /organizations
    await page.goto("/organizations");
    await page.locator("button:has-text('+ New Branch')").click();
    let modal = page.locator("dialog[open]");
    await modal.locator("input#branch-name").fill("Dolo Field Hub");
    await modal.locator("input#branch-code").fill("FO-DOLO");
    await submitCreateForm(page, "Add Branch");
    await expect(page.locator("tbody")).toContainText("Dolo Field Hub");

    // 2. Departments: create and navigate to dedicated detail route
    await page.goto("/organizations/departments");
    await page.locator("button:has-text('+ New Department')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("input#dept-name").fill("Supply & Logistics");
    await modal.locator("input#dept-code").fill("LOG");
    await submitCreateForm(page, "Add Department");

    const deptRow = page.locator("tbody tr", { hasText: "Supply & Logistics" });
    await expect(deptRow).toBeVisible();
    await deptRow.click();
    await expect(page).toHaveURL(/\/organizations\/departments\/[0-9a-f-]+$/);
    await expect(page.locator("main")).toContainText("Supply & Logistics");
    await expect(page.locator("main")).toContainText("Organization-wide");

    // 3. Members: suspend and re-activate seeded staff member
    await page.goto("/organizations/members");
    const staffRow = page.locator("tbody tr", { hasText: "e2e_staff" });
    await expect(staffRow.locator("button:has-text('Suspend')")).toBeVisible();
    await staffRow.locator("button:has-text('Suspend')").click();
    await expect(staffRow.locator("button:has-text('Activate')")).toBeVisible();
    await staffRow.locator("button:has-text('Activate')").click();
    await expect(staffRow.locator("button:has-text('Suspend')")).toBeVisible();

    // 4. Program Detail, Projects (create+edit), and Activities (create+edit)
    await page.goto("/programs");
    await page.locator("input[type='search']").fill("Clean Water Access");
    const progRow = page.locator("tbody tr", { hasText: "Clean Water Access Initiative" });
    await expect(progRow).toBeVisible();
    await progRow.locator("a").click();
    await expect(page).toHaveURL(/\/programs\/[0-9a-f-]+$/);
    await expect(page.locator("main")).toContainText("Clean Water Access Initiative");

    await page.goto("/programs/projects");
    await page.locator("button:has-text('+ New Project')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select#prj-prog").selectOption({ label: "Clean Water Access Initiative" });
    await modal.locator("input#prj-name").fill("Dolo Borehole Rehabilitation");
    await submitCreateForm(page, "Create Project");

    const prjRow = page.locator("tbody tr", { hasText: "Dolo Borehole Rehabilitation" });
    await prjRow.locator("button:has-text('Edit')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select#edit-proj-status").selectOption("in_progress");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();
    await expect(prjRow).toContainText(/in progress/i);

    await page.goto("/programs/activities");
    await page.locator("button:has-text('+ New Activity')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select#act-prj").selectOption({ label: "Dolo Borehole Rehabilitation" });
    await modal.locator("input#act-name").fill("Install Solar Submersible Pump");
    await submitCreateForm(page, "Add Activity");

    const actRow = page.locator("tbody tr", { hasText: "Install Solar Submersible Pump" });
    await actRow.locator("button:has-text('Edit')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select#edit-act-status").selectOption("in_progress");
    await modal.locator("button:has-text('Save Changes')").click();
    await expect(modal).not.toBeVisible();
    await expect(actRow).toContainText(/in progress/i);
  });

  test("verifies grant/requisition/PO detail routes, in-kind donation, and stock write-off", async ({
    page,
  }) => {
    await loginAsE2eAdmin(page);
    await selectOrg(page, "Al Makhtum (owner)");

    // 1. Grant Detail View
    await page.goto("/fundraising/grants");
    await page.locator("tbody tr", { hasText: "Water Resilience 2026" }).locator("a").click();
    await expect(page).toHaveURL(/\/fundraising\/grants\/[0-9a-f-]+$/);
    await expect(page.locator("main")).toContainText("Water Resilience 2026");
    await expect(page.locator("main")).toContainText("GR-LIVE-01");

    // 2. Requisition Detail View
    await page.goto("/procurement");
    await page.locator("tbody tr", { hasText: "Filter Procurement Req Rev2" }).locator("a").click();
    await expect(page).toHaveURL(/\/procurement\/requisitions\/[0-9a-f-]+$/);
    await expect(page.locator("main")).toContainText("Water Filter Unit");

    // 3. Purchase Order Detail View: inspect GRN tab & close issued order
    await page.goto("/procurement/orders");
    await page.locator("tbody tr", { hasText: "Sahel Logistics Ltd" }).locator("a").click();
    await expect(page).toHaveURL(/\/procurement\/orders\/[0-9a-f-]+$/);
    await expect(page.locator("main")).toContainText("Fully Delivered");
    await expect(page.locator("main")).toContainText("Water Filter Unit");

    await page.locator("button", { hasText: "Goods Receipts" }).click();
    await page.locator("tbody tr button", { hasText: "GRN-" }).first().click();
    let modal = page.locator("dialog[open]");
    await expect(modal).toContainText("Receipt GRN-");
    await modal.locator("button:has-text('Close')").click();
    await expect(modal).not.toBeVisible();

    await page.locator("button:has-text('Close Order'):visible").click();
    modal = page.locator("dialog[open]");
    await modal.locator("button:has-text('Close Order')").click();
    await expect(modal).not.toBeVisible();
    await expect(page.locator("main")).toContainText(/closed/i);

    // 4. Inventory In-Kind Donation, Write-Off, and Transaction Detail inspect
    await page.goto("/inventory/movements");
    await page.locator("button:has-text('+ Record Movement')").click();
    await page.locator("div[role='menu'] button:has-text('In-Kind Donation')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(0).selectOption({ label: "East Field Hub (WH-EAST)" });
    await modal.locator("input[placeholder='e.g. UNICEF, USAID, Red Cross']").fill("UNICEF");
    await modal.locator("select").nth(1).selectOption({ label: "Water Filter Unit (WF-01)" });
    await modal.locator("input[placeholder='Quantity']").fill("10");
    await modal.locator("input[placeholder='Unit Cost ($)']").fill("40");
    await modal.locator("button:has-text('Post to Ledger')").click();
    await expect(modal).not.toBeVisible();

    await page.locator("button:has-text('+ Record Movement')").click();
    await page.locator("div[role='menu'] button:has-text('Write-Off')").click();
    modal = page.locator("dialog[open]");
    await modal.locator("select").nth(0).selectOption({ label: "East Field Hub (WH-EAST)" });
    await modal.locator("input[placeholder='e.g. BOARD-APPROVAL-2026-09']").fill("ADJ-2026-01");
    await modal
      .locator("input[placeholder='Reason for discrepancy or write-off']")
      .fill("Damaged casing in transit");
    await modal.locator("select").nth(1).selectOption({ label: "Water Filter Unit (WF-01)" });
    await modal.locator("input[placeholder='Quantity']").fill("1");
    await modal.locator("input[placeholder='Discrepancy reason']").fill("Cracked filter housing");
    await modal.locator("button:has-text('Post to Ledger')").click();
    await expect(modal).not.toBeVisible();

    await page.locator("tbody tr button", { hasText: "TXN-" }).first().click();
    modal = page.locator("dialog[open]");
    await expect(modal).toContainText("Transaction TXN-");
    await modal.locator("button:has-text('Close')").click();
    await expect(modal).not.toBeVisible();
  });

  test("updates account profile and changes password while keeping live session active", async ({
    page,
  }) => {
    await loginAs(page, "e2e_staff", "E2ePass123!");

    await page.locator("a[aria-label='Account settings']").click();
    await expect(page).toHaveURL(/\/account/);
    await expect(page.locator("h1.page-title")).toHaveText("Account Settings");

    // 1. Update profile details and confirm reload persistence + header sync
    await page.locator("input#profile-first-name").fill("Halima");
    await page.locator("input#profile-last-name").fill("Farah");
    await page.locator("input#profile-email").fill("halima.farah@abren.org");
    await page.locator("button:has-text('Save Profile')").click();
    await expect(page.locator(".toast--success")).toContainText("Profile updated successfully.");
    await expect(page.locator("a[aria-label='Account settings']")).toContainText("Halima");

    await page.reload();
    await expect(page.locator("input#profile-first-name")).toHaveValue("Halima");
    await expect(page.locator("input#profile-email")).toHaveValue("halima.farah@abren.org");

    // 2. Wrong current password surfaces real backend field validation error
    await page.locator("input#current-password").fill("WrongPass999!");
    await page.locator("input#new-password").fill("NewStaffPass987!");
    await page.locator("input#confirm-password").fill("NewStaffPass987!");
    await page.locator("button:has-text('Update Password')").click();
    await expect(page.locator("form#password-form")).toContainText("Current password is incorrect.");

    // 3. Valid password change succeeds, keeps current session valid, and allows fresh re-login
    await page.locator("input#current-password").fill("E2ePass123!");
    await page.locator("input#new-password").fill("NewStaffPass987!");
    await page.locator("input#confirm-password").fill("NewStaffPass987!");
    await page.locator("button:has-text('Update Password')").click();
    await expect(page.locator(".toast--success")).toContainText("Password updated successfully.");

    // Session stays authenticated on reload
    await page.reload();
    await expect(page).toHaveURL(/\/account/);

    // Log out and sign back in with the new password, then restore original password
    await page.locator("button:has-text('Log Out')").click();
    await expect(page).toHaveURL(/.*\/login/);
    await loginAs(page, "e2e_staff", "NewStaffPass987!");

    await page.goto("/account");
    await page.locator("input#current-password").fill("NewStaffPass987!");
    await page.locator("input#new-password").fill("E2ePass123!");
    await page.locator("input#confirm-password").fill("E2ePass123!");
    await page.locator("button:has-text('Update Password')").click();
    await expect(page.locator(".toast--success")).toContainText("Password updated successfully.");
  });
});
