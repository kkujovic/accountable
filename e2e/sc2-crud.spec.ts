// Criterion 2: add, find, sort, edit and delete organizations, contacts and deals, and the
// delete rules for linked records. Every change is checked again after a reload (G2).
import { test, expect } from "./fixtures";
import { bodyRows, columnTexts, dialog, expectToast, money, pick, search, settle, sortBy } from "./helpers";

const byText = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });

test("organizations: add, search, sort both ways, edit, delete", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const form = dialog(page, "Add organization");
  await form.getByRole("textbox", { name: "Name" }).fill("Harbor Analytics");
  await form.getByRole("textbox", { name: "Industry" }).fill("Software");
  await form.getByRole("textbox", { name: "Website" }).fill("harbor.example");
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Organization added");
  await expect(form).toBeHidden();

  await page.reload();
  await search(page, "Search organizations", "harbor");
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page).first()).toContainText("Software");
  await search(page, "Search organizations", "");

  await sortBy(page, "Name", "ascending");
  const asc = await columnTexts(page, 0);
  expect(asc).toEqual([...asc].sort(byText));
  await sortBy(page, "Name", "descending");
  expect(await columnTexts(page, 0)).toEqual([...asc].reverse());
  await sortBy(page, "Contacts", "descending");
  const counts = (await columnTexts(page, 3)).map(Number);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));

  await page.getByRole("button", { name: "Edit Harbor Analytics" }).click();
  const edit = dialog(page, "Edit organization");
  await edit.getByRole("textbox", { name: "Industry" }).fill("Data services");
  await edit.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Organization saved");
  await page.reload();
  await search(page, "Search organizations", "harbor");
  await expect(bodyRows(page).first()).toContainText("Data services");

  await page.getByRole("button", { name: "Delete Harbor Analytics" }).click();
  const confirm = dialog(page, "Delete Harbor Analytics?");
  await expect(confirm).toContainText("Harbor Analytics has no contacts or deals.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Organization deleted");
  await page.reload();
  await search(page, "Search organizations", "harbor");
  await expect(page.getByText("No organizations match ‘harbor’")).toBeVisible();
});

test("contacts: add a lead, a qualified contact and a customer, search, sort, edit, delete", async ({ page }) => {
  await page.goto("/contacts");
  const people: [string, string, string][] = [["Lena", "Marsh", "lead"], ["Omar", "Quist", "qualified"], ["Tara", "Voss", "customer"]];
  for (const [first, last, status] of people) {
    await page.getByRole("button", { name: "Add contact" }).click();
    const form = dialog(page, "Add contact");
    await form.getByRole("textbox", { name: "First name" }).fill(first);
    await form.getByRole("textbox", { name: "Last name" }).fill(last);
    await form.getByRole("textbox", { name: "Email" }).fill(`${first.toLowerCase()}@harbor.example`);
    await pick(form, page, "Organization", "Juniper Schools");
    await form.getByRole("combobox", { name: "Status" }).selectOption(status);
    await form.getByRole("button", { name: "Save" }).click();
    await expectToast(page, "Contact added");
    await expect(form).toBeHidden();
  }

  await page.reload();
  await search(page, "Search contacts", "harbor.example");
  await expect(bodyRows(page)).toHaveCount(3);
  expect(await columnTexts(page, 5)).toEqual(["Lead", "Qualified", "Customer"]);
  await sortBy(page, "Name", "descending");
  expect(await columnTexts(page, 0)).toEqual(["Tara Voss", "Omar Quist", "Lena Marsh"]);
  await sortBy(page, "Name", "ascending");
  expect(await columnTexts(page, 0)).toEqual(["Lena Marsh", "Omar Quist", "Tara Voss"]);
  expect(await columnTexts(page, 1)).toEqual(["Juniper Schools", "Juniper Schools", "Juniper Schools"]);

  await page.getByRole("button", { name: "Edit Omar Quist" }).click();
  const edit = dialog(page, "Edit contact");
  await edit.getByRole("textbox", { name: "Job title" }).fill("Head of IT");
  await edit.getByRole("textbox", { name: "Phone" }).fill("+1 555 0199");
  await edit.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Contact saved");
  await page.reload();
  await search(page, "Search contacts", "0199");
  await expect(bodyRows(page)).toHaveCount(1);
  await expect(bodyRows(page).first()).toContainText("Head of IT");

  await page.getByRole("button", { name: "Delete Omar Quist" }).click();
  await dialog(page, "Delete Omar Quist?").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Contact deleted");
  await page.reload();
  await search(page, "Search contacts", "harbor.example");
  await expect(bodyRows(page)).toHaveCount(2);
});

test("deals: add, search, sort by value both ways, edit, delete", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const form = dialog(page, "Add deal");
  await form.getByRole("textbox", { name: "Name" }).fill("Harbor data platform");
  await pick(form, page, "Organization", "Juniper Schools");
  await pick(form, page, "Main contact", "Nadia Hussain");
  await form.getByRole("combobox", { name: "Stage" }).selectOption("proposal");
  await expect(form.getByRole("textbox", { name: "Probability (%)" })).toHaveValue("50");
  await form.getByRole("textbox", { name: "Value (USD)" }).fill("31500");
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Deal added");
  await expect(form).toBeHidden();

  await page.reload();
  await search(page, "Search deals", "harbor data");
  await expect(bodyRows(page)).toHaveCount(1);
  const row = bodyRows(page).first();
  await expect(row).toContainText("Juniper Schools");
  await expect(row).toContainText("Nadia Hussain");
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("$31,500");
  await expect(row).toContainText("$15,750");
  await search(page, "Search deals", "");

  await sortBy(page, "Value", "ascending");
  const asc = (await columnTexts(page, 4)).map(money);
  expect(asc).toEqual([...asc].sort((a, b) => a - b));
  await sortBy(page, "Value", "descending");
  const desc = (await columnTexts(page, 4)).map(money);
  expect(desc).toEqual([...asc].reverse());

  await search(page, "Search deals", "harbor data");
  await page.getByRole("button", { name: "Edit Harbor data platform" }).click();
  const edit = dialog(page, "Edit deal");
  await edit.getByRole("textbox", { name: "Value (USD)" }).fill("40000");
  await edit.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Deal saved");
  await page.reload();
  await search(page, "Search deals", "harbor data");
  await expect(bodyRows(page).first()).toContainText("$40,000");

  await page.getByRole("button", { name: "Delete Harbor data platform" }).click();
  const confirm = dialog(page, "Delete Harbor data platform?");
  await expect(confirm).toContainText("Harbor data platform has no activities.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Deal deleted");
  await page.reload();
  await search(page, "Search deals", "harbor data");
  await expect(page.getByText("No deals match ‘harbor data’")).toBeVisible();
});

test("deleting an organization keeps its contacts and deals, with no organization (O4, D3)", async ({ page }) => {
  await page.goto("/organizations");
  await bodyRows(page).filter({ hasText: "Tidewater Ports" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tidewater Ports" })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  const confirm = dialog(page, "Delete Tidewater Ports?");
  await expect(confirm).toContainText("Tidewater Ports has 3 contacts and 2 deals. They will be kept, with no organization.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expectToast(page, "Organization deleted");

  await page.goto("/contacts");
  await search(page, "Search contacts", "Priya");
  await expect(bodyRows(page)).toHaveCount(1);
  expect((await columnTexts(page, 1))[0]).toBe("—");

  await page.goto("/deals");
  await search(page, "Search deals", "Fleet tracking pilot");
  await expect(bodyRows(page).first()).toContainText("No organization");
  await bodyRows(page).first().click();
  await expect(page.getByText("No organization. Edit the deal to choose one.")).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(page, "Edit deal");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit.getByRole("alert").filter({ hasText: "Choose an organization" })).toBeVisible();
  await expect(edit).toBeVisible();
  await pick(edit, page, "Organization", "Juniper Schools");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.getByRole("link", { name: "Juniper Schools" }).first()).toBeVisible();
});

test("deleting a contact deletes their activities and leaves their deals with no main contact (C6)", async ({ page }) => {
  await page.goto("/contacts");
  await search(page, "Search contacts", "Marcus Bell");
  await bodyRows(page).first().click();
  const timeline = page.getByRole("region", { name: "Timeline" });
  const ownActivity = timeline.locator("li").filter({ hasNot: page.getByText("on deal") }).filter({ has: page.getByRole("button", { name: /^Edit / }) }).first();
  const text = (await ownActivity.locator("p").first().innerText()).trim();
  expect(text.length).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Delete" }).first().click();
  const confirm = dialog(page, "Delete Marcus Bell?");
  await expect(confirm).toContainText("1 activity logged on Marcus Bell will be deleted.");
  await expect(confirm).toContainText("The 2 deals where Marcus Bell is the main contact will be kept, with no main contact.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/contacts$/);

  await page.goto("/deals");
  await search(page, "Search deals", "District licence");
  await expect(bodyRows(page)).toHaveCount(1);
  expect((await columnTexts(page, 2))[0]).toBe("—");
  await bodyRows(page).first().click();
  await expect(page.getByText("No main contact.")).toBeVisible();
  await expect(page.getByText(text)).toHaveCount(0);
});

test("deleting a deal deletes its activities, so they leave its contact's timeline (D6)", async ({ page }) => {
  await page.goto("/deals");
  await search(page, "Search deals", "Analytics add-on");
  await bodyRows(page).first().click();
  const entry = page.getByRole("region", { name: "Timeline" }).locator("li").filter({ has: page.getByRole("button", { name: /^Edit / }) }).first();
  const text = (await entry.locator("p").first().innerText()).trim();

  await page.getByRole("link", { name: "Ana Souza" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Ana Souza" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Timeline" }).getByText(text)).toBeVisible();
  await page.goBack();

  await page.getByRole("button", { name: "Delete" }).first().click();
  const confirm = dialog(page, "Delete Analytics add-on?");
  await expect(confirm).toContainText("Analytics add-on has 1 activity. It will be deleted too.");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/deals$/);
  await expectToast(page, "Deal deleted");

  await page.goto("/contacts");
  await search(page, "Search contacts", "Ana Souza");
  await bodyRows(page).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Ana Souza" })).toBeVisible();
  await settle(page);
  await expect(page.getByRole("region", { name: "Timeline" }).getByText(text)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Timeline" }).getByText("Analytics add-on")).toHaveCount(0);
});

test("Cancel on a delete dialog deletes nothing", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Juniper Schools" }).click();
  const confirm = dialog(page, "Delete Juniper Schools?");
  await expect(confirm).toContainText("Juniper Schools has 3 contacts and 2 deals.");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toBeHidden();
  await page.reload();
  await expect(bodyRows(page).filter({ hasText: "Juniper Schools" })).toHaveCount(1);

  await page.goto("/deals");
  await page.getByRole("button", { name: "Delete Fleet tracking pilot" }).click();
  await dialog(page, "Delete Fleet tracking pilot?").getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(bodyRows(page).filter({ hasText: "Fleet tracking pilot" })).toHaveCount(1);
});
