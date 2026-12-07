import { test, expect } from "@playwright/test";
import { setupMockApi } from "./fixtures";

test.describe("Organizational Structure & Members Workflow", () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { authenticated: true });
    await page.goto("/organizations");
  });

  test("displays branches list and registers an operational branch", async ({ page }) => {
    await expect(page.locator(".page-title")).toHaveText("Branches");
    const nav = page.locator("nav[aria-label='Main Navigation']");
    await expect(nav.locator("a[href='/organizations']")).toBeVisible();
    await expect(nav.locator("a[href='/organizations/departments']")).toBeVisible();
    await expect(nav.locator("a[href='/organizations/members']")).toBeVisible();

    await expect(page.locator("table")).toContainText("Country Headquarters");

    await page.locator("button:has-text('+ New Branch')").first().click();
    const modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#branch-name").fill("Northern Field Base");
    await page.locator("input#branch-code").fill("nfb-01");

    await modal.locator("button:has-text('Add Branch')").click();

    await expect(modal).not.toBeVisible();
    const toast = page.locator(".toast--success");
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('Branch "Northern Field Base" created successfully.');

    await expect(page.locator("table")).toContainText("Northern Field Base");
  });

  test("creates a functional department under Departments register", async ({ page }) => {
    await page.locator("nav[aria-label='Main Navigation'] a[href='/organizations/departments']").click();
    await expect(page.locator(".page-title")).toHaveText("Departments");
    await expect(page.locator("table")).toContainText("Programs & Operations");

    await page.locator("button:has-text('+ New Department')").first().click();
    const modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();

    await page.locator("input#dept-name").fill("Logistics & Fleet");
    await page.locator("input#dept-code").fill("log");

    await modal.locator("button:has-text('Add Department')").click();

    await expect(modal).not.toBeVisible();
    const toast = page.locator(".toast--success");
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('Department "Logistics & Fleet" created successfully.');

    await expect(page.locator("table")).toContainText("Logistics & Fleet");
  });

  test("views team memberships and manages member lifecycle under Members register", async ({ page }) => {
    await page.locator("nav[aria-label='Main Navigation'] a[href='/organizations/members']").click();
    await expect(page.locator(".page-title")).toHaveText("Members");
    await expect(page.locator("table")).toContainText("admin");
    await expect(page.locator("table")).toContainText("admin@abren.org");
    await expect(page.locator(".role-pill")).toHaveText("owner");

    // Add a new member
    await page.locator("button:has-text('+ New Member')").click();
    const modal = page.locator("dialog[open]");
    await expect(modal).toBeVisible();
    await page.locator("input#member-user-id").fill("550e8400-e29b-41d4-a716-446655440000");
    await page.locator("select#member-role").selectOption("staff");
    await modal.locator("button:has-text('Add Member')").click();

    await expect(modal).not.toBeVisible();
    await expect(page.locator(".toast--success")).toContainText("Member added to organization.");
    await expect(page.locator("table")).toContainText("field.coordinator");

    // Suspend -> Activate -> Revoke new member
    const memberRow = page.locator("tbody tr", { hasText: "field.coordinator" });
    await memberRow.locator("button:has-text('Suspend')").click();
    await expect(memberRow).toContainText("Suspended");

    await memberRow.locator("button:has-text('Activate')").click();
    await expect(memberRow).toContainText("Active");

    await memberRow.locator("button:has-text('Revoke')").click();
    const confirmModal = page.locator("dialog[open]");
    await expect(confirmModal).toContainText("Revoke Membership");
    await confirmModal.locator("button:has-text('Revoke Access')").click();
    await expect(confirmModal).not.toBeVisible();
    await expect(memberRow).toContainText("Revoked");
  });
});
