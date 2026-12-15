import { expect, type Locator, type Page } from "@playwright/test";

/** The text of one column in the main table, top to bottom (header row skipped). */
export async function columnTexts(page: Page, index: number): Promise<string[]> {
  const rows = page.locator("table").first().locator("tbody tr");
  return rows.evaluateAll((trs, i) => trs.map((tr) => (tr.children[i] as HTMLElement).innerText.trim()), index);
}

export function bodyRows(page: Page): Locator {
  return page.locator("table").first().locator("tbody tr");
}

export async function search(page: Page, placeholder: string, text: string): Promise<void> {
  const box = page.getByRole("searchbox", { name: placeholder });
  await box.fill(text);
}

/** Picks an option in one of the searchable selects (Radix popover with cmdk). */
export async function pick(scope: Page | Locator, page: Page, field: string, option: string): Promise<void> {
  await scope.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: new RegExp(`^${option}`) }).click();
}

export async function expectToast(page: Page, text: string): Promise<void> {
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: text }).first()).toBeVisible();
}

export function dialog(page: Page, name: string | RegExp): Locator {
  return page.getByRole("dialog", { name });
}

/** Clicks a column heading until the table is sorted that way. */
export async function sortBy(page: Page, header: string, direction: "ascending" | "descending"): Promise<void> {
  const th = page.getByRole("columnheader", { name: new RegExp(`^${header}`) });
  for (let i = 0; i < 3 && (await th.getAttribute("aria-sort")) !== direction; i++) {
    await th.getByRole("button").click();
  }
  await expect(th).toHaveAttribute("aria-sort", direction);
}

export function money(text: string): number {
  return Number(text.replace(/[^0-9.-]/g, ""));
}

/** Waits for the page's requests to settle, so a reload doesn't race a save. */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
}

/** Signs in through the sign-in screen, which must be showing (U2). */
export async function signInAs(page: Page, person: { email: string }, password = "test-password"): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
