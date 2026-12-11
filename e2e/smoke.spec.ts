import { test, expect } from "./fixtures";

// Phase 4 checkpoint: every route renders inside the shell with no console errors.
const ROUTES: [string, string][] = [
  ["/", "Dashboard"],
  ["/organizations", "Organizations"],
  ["/contacts", "Contacts"],
  ["/deals", "Deals"],
  ["/pipeline", "Pipeline"],
  ["/organizations/1", "Tidewater Ports"],
  ["/contacts/1", "Priya Raman"],
  ["/deals/1", "Fleet tracking pilot"],
  ["/no-such-page", "Not found"],
];

for (const [path, title] of ROUTES) {
  test(`${path} renders in the shell`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Sections" });
    await expect(nav.getByRole("link")).toHaveCount(5);
    await expect(page.getByText("Sales, kept in order")).toBeVisible();
    await expect(page.getByRole("region", { name: "Today" })).toBeVisible();
  });
}

test("the sidebar shows the counts and marks the active section", async ({ page }) => {
  await page.goto("/contacts");
  const nav = page.getByRole("navigation", { name: "Sections" });
  await expect(nav.getByRole("link", { name: /Organizations\s*15/ })).toBeVisible();
  await expect(nav.getByRole("link", { name: /Pipeline\s*22/ })).toBeVisible();
  await expect(nav.getByRole("link", { name: /Contacts/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Today" }).getByRole("link", { name: /Late deals\s*4/ })).toBeVisible();

  await nav.getByRole("link", { name: /Pipeline/ }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
});
