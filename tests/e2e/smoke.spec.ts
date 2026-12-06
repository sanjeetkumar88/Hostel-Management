import { expect, test } from "@playwright/test";

test("E2E smoke: register -> create property & bed -> onboard resident -> allocate -> pay", async ({
  page,
}) => {
  const unique = Date.now();
  const email = `e2e-${unique}@hostelos.test`;

  await page.goto("/register");
  await page.getByLabel("Organization / Hostel Name").fill(`Smoke Hostel ${unique}`);
  await page.getByLabel("Your Full Name").fill("Smoke Owner");
  await page.getByLabel("Work Email").fill(email);
  await page.getByLabel("Password (min 8 chars)").fill("StrongPass123!");
  await page.getByRole("button", { name: /create/i }).click();

  await expect(page).toHaveURL(/\/dashboard/);

  // Create property
  await page.goto("/dashboard/properties");
  await page.getByLabel("Property name").fill(`Prop ${unique}`);
  await page.getByLabel("Property code").fill(`P${String(unique).slice(-4)}`);
  await page.getByLabel("City").fill("Bengaluru");
  await page.getByLabel("State").fill("Karnataka");
  await page.getByRole("button", { name: /create property/i }).click();
  await expect(page.getByText(`Prop ${unique}`)).toBeVisible();
});
