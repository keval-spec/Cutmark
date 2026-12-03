import { expect, type Page } from "@playwright/test";

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login")), page.locator("form button[type=submit]").click()]);
}

export const CUSTOMER = { email: "meera@cutmark.test", password: "Customer!234" };
export const ADMIN = { email: "admin@cutmark.test", password: "Admin!234" };

export async function expectNoServerError(page: Page) {
  await expect(page.locator("body")).not.toContainText("Something went wrong");
}
