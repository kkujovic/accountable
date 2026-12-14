// Criterion 9: the "Dark mode" switch turns the whole app dark or light from any page, and the
// choice is still there after a reload (G11, G12, Concern 16).
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { bodyRows, dialog, expectToast, settle } from "./helpers";

// The spec's colors, as computed styles report them.
const LIGHT = {
  page: "rgb(240, 244, 245)",
  panel: "rgb(255, 255, 255)",
  ink: "rgb(7, 59, 76)",
};
const DARK = {
  page: "rgb(4, 35, 46)",
  panel: "rgb(0, 0, 0)",
  soft: "rgb(16, 37, 46)",
  hairline: "rgb(28, 46, 54)",
  ink: "rgb(205, 216, 219)",
  inkMuted: "rgb(147, 169, 177)",
  mist: "rgb(205, 216, 219)",
  midnight: "rgb(7, 59, 76)",
  backdrop: "rgba(0, 0, 0, 0.6)",
  seaGreen: "rgb(6, 214, 160)",
  danger: "rgb(201, 40, 79)",
  white: "rgb(255, 255, 255)",
};

const darkMode = (page: Page) => page.getByRole("switch", { name: "Dark mode" });

async function expectMode(page: Page, mode: "light" | "dark") {
  const colors = mode === "dark" ? DARK : LIGHT;
  await expect(darkMode(page)).toHaveAttribute("aria-checked", String(mode === "dark"));
  await expect(page.locator("body")).toHaveCSS("background-color", colors.page);
  await expect(page.locator("aside")).toHaveCSS("color", colors.ink);
  await expect(page.getByRole("region", { name: "Today" })).toHaveCSS(
    "background-color",
    colors.panel,
  );
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await settle(page);
}

/** Opens a page with dark mode already chosen, as a returning user would. */
async function openDark(page: Page, path: string) {
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  await open(page, path);
}

test("the app starts light, even when Chrome prefers dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, "/");

  await expectMode(page, "light");
});

test("the switch turns the app dark and light, and each choice survives a reload", async ({
  page,
}) => {
  await open(page, "/");

  await darkMode(page).click();
  await expectMode(page, "dark");
  await page.reload();
  await expectMode(page, "dark");

  await darkMode(page).click();
  await expectMode(page, "light");
  await page.reload();
  await expectMode(page, "light");
});

test("the keyboard alone reaches and toggles the switch", async ({ page }) => {
  await open(page, "/");
  const isFocused = () => darkMode(page).evaluate((el) => el === document.activeElement);
  for (let presses = 0; presses < 20 && !(await isFocused()); presses++) {
    await page.keyboard.press("Tab");
  }
  await expect(darkMode(page)).toBeFocused();

  await page.keyboard.press("Space");
  await expectMode(page, "dark");
  await page.keyboard.press("Enter");
  await expectMode(page, "light");
});

test("the mode holds on every section and on a record page", async ({ page }) => {
  await open(page, "/");
  await darkMode(page).click();
  const sections = page.getByRole("navigation", { name: "Sections" });

  for (const name of ["Organizations", "Contacts", "Deals", "Pipeline", "Dashboard"]) {
    await sections.getByRole("link", { name: new RegExp(`^${name}`) }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expectMode(page, "dark");
  }

  await sections.getByRole("link", { name: /^Deals/ }).click();
  await bodyRows(page).first().click();
  await expect(page.getByRole("region", { name: "Timeline" })).toBeVisible();
  await expectMode(page, "dark");
});

test("a dark reload paints dark before the app's script runs", async ({ page }) => {
  await open(page, "/");
  await darkMode(page).click();
  await page.route("**/src/main.tsx*", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }),
  );

  await page.reload();

  await expect(page.locator("#root")).toBeEmpty();
  await expect(page.locator("body")).toHaveCSS("background-color", DARK.page);
});

test("dialogs, the select in one and the Delete button are dark", async ({ page }) => {
  await openDark(page, "/deals");
  const addDeal = page.getByRole("button", { name: "Add deal" });
  await expect(addDeal).toHaveCSS("color", DARK.midnight);
  await expect(addDeal).toHaveCSS("background-color", DARK.seaGreen);

  await addDeal.click();
  const form = dialog(page, "Add deal");
  await expect(form).toHaveCSS("background-color", DARK.panel);
  await expect(page.locator("div.bg-backdrop")).toHaveCSS("background-color", DARK.backdrop);
  await form.getByRole("combobox", { name: "Organization" }).click();
  await expect(page.locator("[data-radix-popper-content-wrapper] > div")).toHaveCSS(
    "background-color",
    DARK.soft,
  );
  await expect(page.locator("[cmdk-item][aria-selected=true]")).toHaveCSS(
    "background-color",
    DARK.hairline,
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();

  await bodyRows(page).first().hover();
  await page
    .getByRole("button", { name: /^Delete / })
    .first()
    .click();
  const remove = page.getByRole("dialog").getByRole("button", { name: "Delete" });
  await expect(remove).toBeEnabled();
  await page.mouse.move(0, 0);
  await expect(remove).toHaveCSS("background-color", DARK.danger);
  await expect(remove).toHaveCSS("color", DARK.white);
});

test("the lost reason tooltip and a toast follow the mode", async ({ page }) => {
  await openDark(page, "/deals");
  await page
    .getByRole("button", { name: /^Lost: / })
    .first()
    .hover();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toHaveCSS("background-color", DARK.mist);
  await expect(tooltip).toHaveCSS("color", DARK.midnight);

  await open(page, "/organizations/1");
  await page.getByRole("button", { name: "Edit" }).first().click();
  await dialog(page, "Edit organization").getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Organization saved");
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toHaveCSS("background-color", DARK.panel);
  await expect(toast).toHaveCSS("color", DARK.ink);
});

test("the charts are drawn in the dark colors", async ({ page }) => {
  await openDark(page, "/");
  const ring = page.getByTestId("pipeline-ring").getByRole("img");
  await expect(ring.locator("circle").first()).toHaveCSS("stroke", DARK.soft);
  await expect(ring.locator("circle[data-stage=negotiation]")).toHaveCSS("stroke", DARK.mist);
  await expect(ring.locator("text").first()).toHaveCSS("fill", DARK.inkMuted);
  await expect(ring.locator("text").last()).toHaveCSS("fill", DARK.ink);

  const step = page.getByTestId("funnel").getByRole("listitem").filter({ hasText: "Negotiation" });
  await expect(step).toHaveCSS("background-color", DARK.mist);
  await expect(step).toHaveCSS("color", DARK.midnight);
  await expect(page.getByTestId("won-bar").first()).toHaveCSS("color", DARK.midnight);

  const chart = page.getByTestId("revenue-chart");
  await expect(chart.locator(".recharts-cartesian-grid line").first()).toHaveCSS(
    "stroke",
    DARK.hairline,
  );
  await expect(chart.locator("path.recharts-area-curve")).toHaveCSS("stroke", DARK.seaGreen);
  await expect(chart.locator("linearGradient stop").first()).toHaveCSS("stop-color", DARK.seaGreen);
  await expect(chart.locator(".recharts-area-dots circle").first()).toHaveCSS("fill", DARK.panel);

  const surface = (await chart.locator(".recharts-surface").first().boundingBox())!;
  await page.mouse.move(surface.x + surface.width * 0.6, surface.y + surface.height / 2);
  const tooltip = page.getByTestId("revenue-tooltip");
  await expect(tooltip.locator("rect")).toHaveCSS("fill", DARK.mist);
  await expect(tooltip.locator("text").first()).toHaveCSS("fill", DARK.midnight);
  await expect(tooltip.locator("text").last()).toHaveCSS("fill", DARK.midnight);
});

test("screenshots of the dashboard and pipeline in both modes", async ({ page }) => {
  test.skip(process.env.SAVE_SCREENSHOTS !== "1", "set SAVE_SCREENSHOTS=1 to save them");
  for (const [name, path] of [
    ["dashboard", "/"],
    ["pipeline", "/pipeline"],
  ]) {
    await open(page, path);
    for (const mode of ["light", "dark"] as const) {
      if ((await darkMode(page).getAttribute("aria-checked")) !== String(mode === "dark")) {
        await darkMode(page).click();
      }
      await expectMode(page, mode);
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, 0);
      await page.screenshot({
        path: `docs/changes/dark-mode/${name}-${mode}.png`,
        fullPage: true,
        animations: "disabled",
      });
    }
  }
});
