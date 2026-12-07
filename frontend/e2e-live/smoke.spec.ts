import { test, expect, type Page } from "@playwright/test";

async function loginAsE2eAdmin(page: Page) {
  await page.goto("/login");
  await page.locator("input#username").fill("e2e_admin");
  await page.locator("input#password").fill("E2ePass123!");
  await page.locator("button.login-btn").click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await expect(page.locator(".page-title")).toHaveText("Overview");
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
});
