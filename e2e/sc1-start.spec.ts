// Criterion 1: start the app, sign in and see the business at a glance. The dashboard shows
// its figures, charts, follow-ups and recent activity; every other section shows sample
// records; the sidebar counts are filled in.
import { RILEY, test, expect } from "./fixtures";
import { bodyRows, money, signInAs } from "./helpers";

test.describe("starting signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the sign-in screen comes first, and signing in lands on the dashboard", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();

    await signInAs(page, RILEY);

    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    expect(money(await page.getByTestId("figure-revenue").innerText())).toBeGreaterThan(0);
  });
});

test("the dashboard opens with figures, charts, follow-ups and recent activity", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

  for (const id of ["figure-revenue", "figure-open", "figure-expected"]) {
    expect(money(await page.getByTestId(id).innerText())).toBeGreaterThan(0);
  }
  await expect(page.getByTestId("figure-win-rate")).toHaveText(/^\d+%$/);
  await expect(page.getByTestId("dashboard-summary")).toContainText(/so far: \$[\d,]+ USD won from \d+ deals?\./);

  await expect(page.getByTestId("revenue-chart").locator(".recharts-area-curve")).toBeVisible();
  await expect(page.getByTestId("deals-won-chart").getByRole("listitem")).toHaveCount(6);
  await expect(page.getByTestId("funnel").getByRole("listitem")).toHaveCount(5);
  await expect(page.getByTestId("pipeline-ring").locator("circle[data-stage]")).toHaveCount(4);
  expect(await page.getByRole("region", { name: "Follow-ups" }).getByTestId("follow-up").count()).toBeGreaterThan(0);
  await expect(page.getByRole("region", { name: "Recent activity" }).getByTestId("recent-entry")).toHaveCount(10);
});

test("every section shows the sample records, and the sidebar counts match", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Sections" });
  const counts: Record<string, number> = { Organizations: 15, Contacts: 48, Deals: 45 };
  for (const [section, count] of Object.entries(counts)) {
    await expect(nav.getByRole("link", { name: new RegExp(`${section}\\s*${count}`) })).toBeVisible();
    await nav.getByRole("link", { name: new RegExp(section) }).click();
    await expect(page.getByRole("heading", { level: 1, name: section })).toBeVisible();
    await expect(bodyRows(page)).toHaveCount(count);
  }

  await expect(nav.getByRole("link", { name: /Pipeline\s*22/ })).toBeVisible();
  await nav.getByRole("link", { name: /Pipeline/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  await expect(page.getByText("22 open deals")).toBeVisible();
  let open = 0;
  for (const label of ["New", "Qualified", "Proposal", "Negotiation"]) {
    open += await page.getByRole("list", { name: `${label} deals` }).locator("li").count();
  }
  expect(open).toBe(22);

  const today = page.getByRole("region", { name: "Today" });
  await expect(today.getByRole("link", { name: /Follow-ups overdue\s*\d+/ })).toBeVisible();
  await expect(today.getByRole("link", { name: /Late deals\s*4/ })).toBeVisible();
  await today.getByRole("link", { name: /Follow-ups overdue/ }).click();
  await expect(page).toHaveURL(/\/#follow-ups$/);
  await expect(page.getByRole("region", { name: "Follow-ups" })).toBeInViewport();
});
