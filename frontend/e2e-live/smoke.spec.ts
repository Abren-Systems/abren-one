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

test.describe("Live Backend E2E Smoke Suite", () => {
  test("authenticates via session+CSRF, switches tenant header, and logs out", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/.*\/login/);

    await loginAsE2eAdmin(page);

    const orgSelect = page.locator("select#org-select");
    await expect(orgSelect).toContainText("Al Makhtum (owner)");
    await expect(orgSelect).toContainText("Sahel Health Network (owner)");

    // Select Al Makhtum explicitly (ensure known starting tenant)
    await orgSelect.selectOption({ label: "Al Makhtum (owner)" });
    await expect(page.locator(".metric-val").first()).toHaveText("28");

    // Switching tenant updates X-Organization-ID and reloads real server KPI counts
    await orgSelect.selectOption({ label: "Sahel Health Network (owner)" });
    await expect(page.locator(".metric-val").first()).toHaveText("1");

    // Switch back to Al Makhtum
    await orgSelect.selectOption({ label: "Al Makhtum (owner)" });
    await expect(page.locator(".metric-val").first()).toHaveText("28");

    // Logout terminates server session cleanly
    await page.locator("button:has-text('Log Out')").click();
    await expect(page).toHaveURL(/.*\/login/);
    await page.goto("/");
    await expect(page).toHaveURL(/.*\/login/);
  });

  test("paginates, searches, creates, and persists programs against live DRF API", async ({ page }) => {
    await loginAsE2eAdmin(page);
    await page.locator("select#org-select").selectOption({ label: "Al Makhtum (owner)" });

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
    await modal.locator("button:has-text('Create Program')").click();

    await expect(modal).not.toBeVisible();
    await expect(page.locator(".toast--success")).toContainText('Program "WASH Emergency Response" created successfully.');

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
    await page.locator("select#org-select").selectOption({ label: "Al Makhtum (owner)" });

    await page.goto("/finance");
    await expect(page.locator(".page-title")).toHaveText("Accounts");

    // Create first account
    await page.locator("button:has-text('+ New Account')").first().click();
    let modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#acc-code").fill("1010");
    await page.locator("select#acc-type").selectOption("asset");
    await page.locator("input#acc-name").fill("Cash and Bank Balances");
    await modal.locator("button:has-text('Create Account')").click();

    await expect(modal).not.toBeVisible();
    await expect(page.locator(".toast--success")).toContainText("Account 1010 created successfully.");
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
    await page.locator("select#org-select").selectOption({ label: "Al Makhtum (owner)" });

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
    await page.locator("select#org-select").selectOption({ label: "Al Makhtum (owner)" });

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
});
