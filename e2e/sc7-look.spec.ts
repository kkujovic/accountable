// Criterion 7: it looks like the chosen mockup. The charts are there, the brand fonts are in
// use, nothing is fetched from beyond this machine, and full-page screenshots of every
// section, in both modes, are saved to test-results/look/ for the eye check.
import { test, expect } from "./fixtures";

const PAGES: [string, string][] = [
  ["dashboard", "/"],
  ["organizations", "/organizations"],
  ["contacts", "/contacts"],
  ["deals", "/deals"],
  ["pipeline", "/pipeline"],
  ["organization", "/organizations/1"],
  ["contact", "/contacts/1"],
  ["deal", "/deals/1"],
];

test("the dashboard has a line chart, a bar chart, the funnel and the pipeline ring", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("revenue-chart").locator("path.recharts-area-curve")).toBeVisible();
  await expect(page.getByTestId("revenue-chart").locator("linearGradient")).toHaveCount(1);
  expect(await page.getByTestId("deals-won-chart").getByTestId("won-bar").count()).toBeGreaterThan(0);
  await expect(page.getByTestId("funnel").getByRole("listitem")).toHaveCount(5);
  await expect(page.getByTestId("pipeline-ring").getByRole("img")).toBeVisible();
});

test("the brand fonts are in use and loaded", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("dashboard-summary")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const family = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(await family("h1")).toMatch(/^"?Instrument Sans"?/);
  expect(await family("[data-testid=dashboard-summary]")).toMatch(/^"?Instrument Serif"?/);
  expect(await family("[data-testid=figure-revenue]")).toMatch(/^"?JetBrains Mono"?/);
  const loaded = await page.evaluate(() => ["Instrument Sans", "Instrument Serif", "JetBrains Mono"].map((f) => document.fonts.check(`16px "${f}"`)));
  expect(loaded).toEqual([true, true, true]);
});

test("no request leaves this machine", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname) && url.protocol !== "data:") outside.push(request.url());
  });
  for (const [, path] of PAGES) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(outside).toEqual([]);
});

for (const mode of ["light", "dark"]) {
  for (const width of [1440, 1280]) {
    test(`full-page screenshots in ${mode} mode at ${width}px`, async ({ page }) => {
      await page.addInitScript((m) => localStorage.setItem("accountable-theme", m), mode);
      await page.setViewportSize({ width, height: 900 });
      for (const [name, path] of PAGES) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);
        await expect(page.getByRole("switch", { name: "Dark mode" })).toBeChecked({
          checked: mode === "dark",
        });
        // Nothing spills sideways out of the page at this width (G8).
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
        await page.screenshot({
          path: `test-results/look/${name}-${width}-${mode}.png`,
          fullPage: true,
        });
      }
    });
  }
}
