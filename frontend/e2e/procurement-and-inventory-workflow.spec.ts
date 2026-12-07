import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures";

test.describe("Procurement & Inventory Operations Workflow", () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { authenticated: true });
  });

  test("can navigate from dashboard to procurement and switch registers via sidebar", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".page-title")).toHaveText("Overview");

    await page.locator(".tile[href='/procurement']").click();
    await expect(page).toHaveURL(/.*\/procurement/);
    await expect(page.locator(".page-title")).toHaveText("Requisitions");

    const nav = page.locator("nav[aria-label='Main Navigation']");
    await nav.locator("a[href='/procurement/orders']").click();
    await expect(page).toHaveURL(/.*\/procurement\/orders/);
    await expect(page.locator(".page-title")).toHaveText("Orders");

    await nav.locator("a[href='/procurement/receipts']").click();
    await expect(page).toHaveURL(/.*\/procurement\/receipts/);
    await expect(page.locator(".page-title")).toHaveText("Receipts");

    await nav.locator("a[href='/procurement/vendors']").click();
    await expect(page).toHaveURL(/.*\/procurement\/vendors/);
    await expect(page.locator(".page-title")).toHaveText("Vendors");
  });

  test("can navigate from dashboard to inventory and switch inventory registers", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".page-title")).toHaveText("Overview");

    await page.locator(".tile[href='/inventory']").click();
    await expect(page).toHaveURL(/.*\/inventory/);
    await expect(page.locator("h1")).toHaveText("Balances");

    const nav = page.locator("nav[aria-label='Main Navigation']");
    await nav.locator("a[href='/inventory/movements']").click();
    await expect(page.locator("h1")).toHaveText("Movements");
    await expect(page.locator(".inventory-view")).toBeVisible();

    await nav.locator("a[href='/inventory/items']").click();
    await expect(page.locator("h1")).toHaveText("Items");
    await expect(page.locator(".inventory-view")).toBeVisible();

    await nav.locator("a[href='/inventory/warehouses']").click();
    await expect(page.locator("h1")).toHaveText("Warehouses");
    await expect(page.locator(".inventory-view")).toBeVisible();
  });

  test("can close an issued order from detail view and inspect goods receipt details", async ({ page }) => {
    await page.goto("/procurement/orders");
    await expect(page.locator("table")).toContainText("PO-2026-001");

    // Row click navigates to detail view
    await page.locator("tbody tr", { hasText: "PO-2026-001" }).click();
    await expect(page).toHaveURL(/.*\/procurement\/orders\/po-1/);
    await expect(page.locator(".page-title")).toHaveText("PO PO-2026-001");
    await expect(page.locator(".page-header")).toContainText("Fully Delivered");

    // Check Delivery Position tab
    await page.locator("[role='tab']", { hasText: "Delivery Position" }).click();
    await expect(page.locator("[aria-label='Order delivery position table']")).toContainText("100.00 units");

    // Close Order flow
    await page.locator("button:has-text('Close Order')").first().click();
    const closeModal = page.locator("dialog[open]");
    await expect(closeModal).toContainText("Close Purchase Order");
    await closeModal.locator("button:has-text('Close Order')").click();
    await expect(closeModal).not.toBeVisible();
    await expect(page.locator(".toast--success")).toContainText("Purchase Order closed.");

    // Open Requisition detail view, inspect fulfillment, and return to draft
    await page.locator("nav[aria-label='Main Navigation'] a[href='/procurement']").click();
    await page.locator("tbody tr", { hasText: "REQ-2026-001" }).click();
    await expect(page).toHaveURL(/.*\/procurement\/requisitions\/req-1/);
    await expect(page.locator(".page-header")).toContainText("Fully Fulfilled");

    await page.locator("[role='tab']", { hasText: "Fulfillment" }).click();
    await expect(page.locator("[aria-label='Requisition fulfillment table']")).toContainText("Clean Water Filters");

    await page.locator("button:has-text('Return to Draft')").click();
    await expect(
      page.locator(".toast--success", { hasText: "Requisition returned to draft." })
    ).toBeVisible();
    await expect(page.locator(".page-header")).toContainText("Draft");

    // Open Goods Receipts and view GRN detail modal
    await page.locator("nav[aria-label='Main Navigation'] a[href='/procurement/receipts']").click();
    await expect(page.locator("[aria-label='Goods receipts table'] table")).toContainText("GRN-2026-001");
    await page.locator("tbody tr", { hasText: "GRN-2026-001" }).click();

    const grnModal = page.locator("dialog[open]");
    await expect(grnModal).toBeVisible();
    await expect(grnModal).toContainText("Receipt GRN-2026-001");
    await expect(grnModal).toContainText("Clean Water Filters");
    await expect(grnModal).toContainText("All seals verified");
  });
});
