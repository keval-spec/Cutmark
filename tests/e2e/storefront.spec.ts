import { expect, test } from "@playwright/test";
import { CUSTOMER, login } from "./helpers";

test("guest browses six divisions and gets a live price", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/products");
  for (const d of ["Labels & Stickers", "Race & Event Numbers", "MTB Boards", "Stamps", "Trophies", "Laser-Cut Work"]) {
    await expect(page.getByText(d).first()).toBeVisible();
  }
  await page.goto("/products/race-bibs");
  const price = page.getByTestId("line-total");
  await expect(price).toContainText("₹");
  const before = await price.textContent();
  await page.getByRole("spinbutton", { name: "Quantity", exact: true }).first().fill("750");
  await page.getByRole("spinbutton", { name: "Quantity", exact: true }).first().blur();
  await expect(price).not.toHaveText(before!);
});

test("protected pages redirect to login and customers can't open the console", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount/);
  await login(page, CUSTOMER.email, CUSTOMER.password);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/account/);
});
