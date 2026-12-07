import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures";

test.describe("Procurement & Inventory Operations Workflow", () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { authenticated: true });
  });

  test("can navigate from dashboard to procurement and switch registers via sidebar", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".page-title")).toHaveText("Operations Overview");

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
    await expect(page.locator(".page-title")).toHaveText("Operations Overview");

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
});
