import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures";

test.describe("Finance & General Ledger Workflow", () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { authenticated: true });
    await page.goto("/finance");
  });

  test("displays chart of accounts and adds a new general ledger account", async ({ page }) => {
    await expect(page.locator(".page-title")).toHaveText("Accounts");
    const nav = page.locator("nav[aria-label='Main Navigation']");
    await expect(nav.locator("a[href='/finance']")).toBeVisible();
    await expect(nav.locator("a[href='/finance/journal']")).toBeVisible();
    await expect(nav.locator("a[href='/finance/trial-balance']")).toBeVisible();

    await expect(page.locator("table")).toContainText("Cash and Bank Balances");

    await page.locator("button:has-text('+ Add Account')").first().click();
    const modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#acc-code").fill("1020");
    await page.locator("select#acc-type").selectOption("asset");
    await page.locator("input#acc-name").fill("Petty Cash Fund");

    await modal.locator("button:has-text('Create Account')").click();

    await expect(modal).not.toBeVisible();
    const toast = page.locator(".toast--success");
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Account 1020 created successfully.");

    await expect(page.locator("table")).toContainText("Petty Cash Fund");
  });

  test("records a double-entry balanced journal entry", async ({ page }) => {
    await page.locator("nav[aria-label='Main Navigation'] a[href='/finance/journal']").click();
    await expect(page.locator(".page-title")).toHaveText("Journal");
    await expect(page.locator("table")).toContainText("JE-2026-0001");

    await page.locator("button:has-text('+ Record Journal Entry')").first().click();
    const modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#je-date").fill("2026-02-01");
    await page.locator("input#je-memo").fill("Monthly Bank Service Fee");

    const rows = modal.locator(".line-row");
    await rows.nth(0).locator("select").selectOption("acc-1");
    await rows.nth(0).locator("input[placeholder='Debit']").fill("100.00");

    await rows.nth(1).locator("select").selectOption("acc-2");
    await rows.nth(1).locator("input[placeholder='Credit']").fill("100.00");

    await expect(modal.locator(".balance-pill")).toContainText("✓ Balanced");

    await modal.locator("button:has-text('Record Entry')").click();

    await expect(modal).not.toBeVisible();
    const toast = page.locator(".toast--success");
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Journal entry recorded successfully.");

    await expect(page.locator("table")).toContainText("Monthly Bank Service Fee");
  });

  test("calculates and renders balanced trial balance", async ({ page }) => {
    await page.locator("nav[aria-label='Main Navigation'] a[href='/finance/trial-balance']").click();
    await expect(page.locator(".page-title")).toHaveText("Trial Balance");

    await expect(page.locator(".tb-status-badge")).toBeVisible();
    await expect(page.locator(".tb-status-badge.balanced")).toContainText("✓ LEDGER BALANCED");
    await expect(page.locator("table")).toContainText("Cash and Bank Balances");
    await expect(page.locator("table")).toContainText("Grant Revenue");
  });
});
