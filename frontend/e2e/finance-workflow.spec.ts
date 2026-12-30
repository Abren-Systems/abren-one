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
    await expect(nav.locator("a[href='/finance/fiscal-periods']")).toBeVisible();

    await expect(page.locator("table")).toContainText("Cash and Bank Balances");

    await page.locator("button:has-text('+ New Account')").first().click();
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

    await page.locator("button:has-text('+ Record Entry')").first().click();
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

  test("calculates, renders, and filters balanced trial balance", async ({ page }) => {
    await page.locator("nav[aria-label='Main Navigation'] a[href='/finance/trial-balance']").click();
    await expect(page.locator(".page-title")).toHaveText("Trial Balance");

    await expect(page.locator(".tb-status-badge")).toBeVisible();
    await expect(page.locator(".tb-status-badge.balanced")).toContainText("LEDGER BALANCED");
    await expect(page.locator("table")).toContainText("Cash and Bank Balances");
    await expect(page.locator("table")).toContainText("Grant Revenue");

    const periodSelect = page.locator("select[aria-label='Filter trial balance by fiscal period']");
    const currencySelect = page.locator("select[aria-label='Filter trial balance by currency']");
    await periodSelect.selectOption("2026::1");
    await currencySelect.selectOption("ETB");

    await expect(page.locator("table")).toContainText("30000.00");
    await expect(page.locator("main")).toContainText("ETB");

    await page.locator("button:has-text('Reset')").click();
    await expect(page.locator("table")).toContainText("50000.00");
  });

  test("lists, closes, and reopens fiscal periods", async ({ page }) => {
    await page.locator("nav[aria-label='Main Navigation'] a[href='/finance/fiscal-periods']").click();
    await expect(page.locator(".page-title")).toHaveText("Fiscal Periods");

    const period1Row = page.locator("tbody tr", { hasText: "Period 1" });
    await expect(period1Row).toContainText("Open");
    await expect(page.locator("tbody tr", { hasText: "Period 3" })).toContainText("Closed");

    await period1Row.locator("button:has-text('Close Period')").click();
    let modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();
    await modal.locator("button:has-text('Confirm Close')").click();
    await expect(modal).not.toBeVisible();

    await expect(page.locator(".toast--success", { hasText: "closed" })).toBeVisible();
    await expect(period1Row).toContainText("Closed");
    await expect(period1Row.locator("button:has-text('Reopen Period')")).toBeVisible();

    await period1Row.locator("button:has-text('Reopen Period')").click();
    modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();
    await modal.locator("button:has-text('Confirm Reopen')").click();
    await expect(modal).not.toBeVisible();

    await expect(page.locator(".toast--success", { hasText: "reopened" })).toBeVisible();
    await expect(period1Row).toContainText("Open");
  });
});
