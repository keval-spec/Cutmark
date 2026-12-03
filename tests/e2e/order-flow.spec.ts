import { expect, test } from "@playwright/test";
import { ADMIN, CUSTOMER, login } from "./helpers";

test.describe.configure({ mode: "serial" });

let orderPath = "";

test("customer designs, pays (after a declined card) and approves the proof", async ({ page }) => {
  test.setTimeout(90_000);
  await login(page, CUSTOMER.email, CUSTOMER.password);
  await page.goto("/design/custom-vinyl-stickers");
  await expect(page.locator("[data-artboard]")).toBeVisible();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await expect(page).toHaveURL(/\/cart\?added=1/);
  await page.getByRole("link", { name: /Checkout/ }).click();

  await page.getByLabel("Phone").fill("+91 98765 43210");
  await page.locator("label", { hasText: "Studio pickup" }).click();
  await page.getByLabel("Card number").fill("4000 0000 0000 0002");
  await page.getByRole("button", { name: /^Pay/ }).click();
  await expect(page.getByText("The demo bank declined this payment", { exact: false })).toBeVisible();

  await page.getByRole("tab", { name: "UPI" }).click();
  await page.getByRole("button", { name: /Retry payment/ }).click();
  await expect(page).toHaveURL(/\/checkout\/success/);
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();

  await page.getByRole("link", { name: /Review your proof/ }).click();
  await expect(page).toHaveURL(/\/account\/orders\//);
  orderPath = new URL(page.url()).pathname;
  await page.getByRole("button", { name: "Approve proof" }).click();
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: /Approve v1/ }).click();
  await expect(page.getByText("Approved", { exact: false }).first()).toBeVisible();
});

test("studio sees the approved job and generates print files", async ({ page }) => {
  test.setTimeout(90_000);
  await login(page, ADMIN.email, ADMIN.password);
  const id = orderPath.split("/").pop();
  await page.goto(`/admin/orders/${id}`);
  await expect(page.getByText("Approval gate cleared")).toBeVisible();
  await page.getByRole("button", { name: /Generate print files/ }).click();
  await expect(page.getByText(/_Print\.pdf$/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/_Print-300dpi\.png$/)).toBeVisible();
  await page.getByRole("button", { name: /Move to Completed/ }).click();
  await expect(page.getByText("Completed").first()).toBeVisible();
});
