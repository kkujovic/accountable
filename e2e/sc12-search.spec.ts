// Criterion 12: the top bar's search finds organizations, contacts and deals by part of
// their name in any case, opens one by keyboard or click, and says when nothing matches.
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const box = (page: Page) =>
  page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
const results = (page: Page) => page.getByRole("listbox", { name: "Search results" });
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

async function openDeals(page: Page) {
  await page.goto("/deals");
  await expect(heading(page, "Deals")).toBeVisible();
}

test("part of a name in mixed case finds an organization, a contact and a deal", async ({ page }) => {
  await openDeals(page);

  await box(page).fill("tIDEwat");
  await expect(results(page).getByRole("option", { name: /^Tidewater Ports/ })).toBeVisible();

  await box(page).fill("RAMAN");
  await expect(results(page).getByRole("option", { name: /^Priya Raman/ })).toBeVisible();

  await box(page).fill("fleet TRACK");
  const deal = results(page).getByRole("option", { name: /^Fleet tracking pilot/ });
  await expect(deal).toBeVisible();
  await expect(deal).toContainText("Tidewater Ports");
});

test("the arrow keys and Enter open one result, a click opens another", async ({ page }) => {
  await openDeals(page);

  await box(page).fill("priya");
  await expect(results(page).getByRole("option", { name: /^Priya Raman/ })).toHaveAttribute("aria-selected", "true");
  await box(page).press("ArrowDown");
  await box(page).press("ArrowUp");
  await box(page).press("Enter");
  await expect(heading(page, "Priya Raman")).toBeVisible();
  await expect(box(page)).toHaveValue("");
  await expect(results(page)).toBeHidden();

  await box(page).fill("tidewater");
  await results(page).getByRole("option", { name: /^Tidewater Ports/ }).click();
  await expect(heading(page, "Tidewater Ports")).toBeVisible();
});

test("Escape closes the list, and a second Escape clears the box", async ({ page }) => {
  await openDeals(page);

  await box(page).fill("tide");
  await expect(results(page)).toBeVisible();
  await box(page).press("Escape");
  await expect(results(page)).toBeHidden();
  await expect(box(page)).toHaveValue("tide");
  await box(page).press("Escape");
  await expect(box(page)).toHaveValue("");
});

test("a search with no match says so", async ({ page }) => {
  await openDeals(page);

  await box(page).fill("qwxz");

  await expect(results(page)).toContainText("No matches for “qwxz”");
});
