import { test, expect } from "./fixtures";

// Every route renders inside the shell, signed in, with no console errors; signed out, the
// sign-in screen.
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

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the sign-in screen renders on its own, with no sidebar", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByText("To get an account, ask whoever runs Accountable for your team.")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
  });
});
