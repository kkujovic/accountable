// Criterion 6: the dashboard's figures are right and follow every change (H1–H8).
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { bodyRows, columnTexts, dialog, expectToast, money, search } from "./helpers";

async function figures(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("figure-revenue")).toBeVisible();
  const current = page.getByTestId("deals-won-chart").locator("li[data-month]").last();
  const label = (await current.getAttribute("aria-label")) ?? "";
  return {
    revenue: money(await page.getByTestId("figure-revenue").innerText()),
    open: money(await page.getByTestId("figure-open").innerText()),
    expected: money(await page.getByTestId("figure-expected").innerText()),
    wonThisMonth: Number(/: (\d+) deals? won/.exec(label)?.[1]),
    monthToDate: label.includes("month to date"),
  };
}

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("a deal marked Won moves revenue, open pipeline and the month's bar", async ({ page }) => {
  const before = await figures(page);
  expect(before.monthToDate).toBe(true);

  await page.goto("/deals");
  await search(page, "Search deals", "District licence");
  await bodyRows(page).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "District licence" })).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  const form = dialog(page, "Edit deal");
  await form.getByRole("combobox", { name: "Stage" }).selectOption("won");
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Deal saved");

  // Back to the dashboard through the sidebar, as a person would (H8).
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: /Dashboard/ }).click();
  await expect(page.getByTestId("figure-revenue")).toHaveText(new RegExp(`^\\$${(before.revenue + 64_000).toLocaleString("en-US")}`));
  const after = await figures(page);
  expect(after.revenue).toBe(before.revenue + 64_000);
  expect(after.open).toBe(before.open - 64_000);
  expect(after.expected).toBe(before.expected - 6_400);
  expect(after.wonThisMonth).toBe(before.wonThisMonth + 1);
});

test("a follow-up due tomorrow appears in follow-ups", async ({ page }) => {
  await page.goto("/contacts");
  await search(page, "Search contacts", "Ines Duarte");
  await bodyRows(page).first().click();
  await page.getByRole("region", { name: "Timeline" }).getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity for Ines Duarte");
  await form.getByRole("radio", { name: "Email" }).click();
  await form.getByRole("textbox", { name: "Description" }).fill("Send Ines the onboarding pack");
  await form.getByLabel(/Follow-up date/).fill(tomorrow());
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Activity logged");

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: /Dashboard/ }).click();
  const item = page.getByRole("region", { name: "Follow-ups" }).getByTestId("follow-up").filter({ hasText: "Send Ines the onboarding pack" });
  await expect(item).toContainText("Tomorrow");
  await expect(item.getByRole("link", { name: "Ines Duarte" })).toBeVisible();
});

test("the headline figures agree with the deals table's own totals", async ({ page }) => {
  const dash = await figures(page);
  const lateText = await page.getByRole("region", { name: "Headline figures" }).getByText(/\d+ deals? · \d+ late/).innerText();
  const [openCount, late] = lateText.match(/\d+/g)!.map(Number);

  await page.goto("/deals");
  await expect(bodyRows(page)).toHaveCount(45);
  const stages = await columnTexts(page, 3);
  const values = (await columnTexts(page, 4)).map(money);
  const expected = (await columnTexts(page, 6)).map(money);
  const closes = await columnTexts(page, 7);
  const isOpen = stages.map((s) => s !== "Won" && s !== "Lost");
  const sum = (xs: number[]) => xs.reduce((a, x, i) => a + (isOpen[i] ? x : 0), 0);

  expect(sum(values)).toBe(dash.open);
  expect(sum(expected)).toBe(dash.expected);
  expect(isOpen.filter(Boolean).length).toBe(openCount);
  expect(closes.filter((c, i) => isOpen[i] && c.includes("Late")).length).toBe(late);
  await expect(page.getByText(`${dash.open.toLocaleString("en-US")} USD in open deals, ${late} of them late.`)).toBeVisible();
});
