// Criterion 3: the contacts status filter, and the links between linked records.
import { test, expect } from "./fixtures";
import { bodyRows, columnTexts } from "./helpers";

const CHOICES: [string, string | null, string | null][] = [
  ["Leads", "lead", "Lead"],
  ["Qualified", "qualified", "Qualified"],
  ["Customers", "customer", "Customer"],
  ["All", null, null],
];

test("the contacts status filter shows only that status, with matching counts, kept in the URL (C3)", async ({ page }) => {
  await page.goto("/contacts");
  const group = page.getByRole("radiogroup", { name: "Status" });
  const counts: Record<string, number> = {};
  for (const [label] of CHOICES) {
    const radio = group.getByRole("radio", { name: new RegExp(`^${label}`) });
    // The counts arrive after the list; read each once it's there.
    await expect(radio).toContainText(/\d/);
    const text = await radio.innerText();
    counts[label] = Number(text.replace(/\D/g, ""));
  }
  expect(counts.Leads + counts.Qualified + counts.Customers).toBe(counts.All);

  for (const [label, param, pill] of CHOICES) {
    await group.getByRole("radio", { name: new RegExp(`^${label}`) }).click();
    await expect(page).toHaveURL(param ? new RegExp(`/contacts\\?status=${param}$`) : /\/contacts$/);
    await expect(bodyRows(page)).toHaveCount(counts[label]);
    if (pill) expect(new Set(await columnTexts(page, 5))).toEqual(new Set([pill]));

    await page.reload();
    await expect(group.getByRole("radio", { name: new RegExp(`^${label}`) })).toHaveAttribute("aria-checked", "true");
    await expect(bodyRows(page)).toHaveCount(counts[label]);
  }
});

test("organization, contact and deal pages link to each other (O3, C4, D5)", async ({ page }) => {
  await page.goto("/organizations");
  await bodyRows(page).filter({ hasText: "Tidewater Ports" }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  const orgUrl = page.url();

  const contacts = page.getByRole("region", { name: "Contacts" });
  const deals = page.getByRole("region", { name: "Deals" });
  for (const name of ["Priya Raman", "Callum Reid", "Ines Duarte"]) await expect(contacts.getByRole("link", { name })).toBeVisible();
  for (const name of ["Fleet tracking pilot", "Analytics"]) await expect(deals.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(deals).toContainText("$18,000");

  // Organization → contact → its organization and its deals.
  await contacts.getByRole("link", { name: "Priya Raman" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Priya Raman" })).toBeVisible();
  const contactUrl = page.url();
  await expect(page.getByRole("region", { name: "Organization" }).getByRole("link", { name: "Tidewater Ports" })).toBeVisible();
  const contactDeals = page.getByRole("region", { name: "Deals" });
  await expect(contactDeals.getByRole("link", { name: "Fleet tracking pilot" })).toBeVisible();
  await expect(contactDeals.getByRole("link", { name: "Analytics", exact: true })).toBeVisible();

  // Contact → deal → its organization and main contact.
  await contactDeals.getByRole("link", { name: "Fleet tracking pilot" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fleet tracking pilot" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Organization" }).getByRole("link", { name: "Tidewater Ports" })).toBeVisible();
  await page.getByRole("region", { name: "Main contact" }).getByRole("link", { name: "Priya Raman" }).click();
  await expect(page).toHaveURL(contactUrl);

  await page.getByRole("region", { name: "Organization" }).getByRole("link", { name: "Tidewater Ports" }).click();
  await expect(page).toHaveURL(orgUrl);
  await expect(page.getByRole("heading", { level: 1, name: "Tidewater Ports" })).toBeVisible();

  // The deal's own page links to its organization.
  await deals.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analytics" })).toBeVisible();
  await page.getByRole("region", { name: "Organization" }).getByRole("link", { name: "Tidewater Ports" }).click();
  await expect(page).toHaveURL(orgUrl);
});

test("the deals table opens the deal page, and its links work", async ({ page }) => {
  await page.goto("/deals");
  await bodyRows(page).filter({ hasText: "District licence" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "District licence" })).toBeVisible();
  await page.getByRole("region", { name: "Main contact" }).getByRole("link", { name: "Marcus Bell" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Marcus Bell" })).toBeVisible();
  await page.getByRole("link", { name: "Contacts", exact: true }).first().click();
  await expect(page).toHaveURL(/\/contacts$/);
});
