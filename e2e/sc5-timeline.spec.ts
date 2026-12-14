// Criterion 5: logging activities, the timelines they appear in, stage changes, editing
// and deleting activities, and follow-ups marked done, in a timeline or on the dashboard.
import { test, expect } from "./fixtures";
import { bodyRows, dialog, expectToast, search } from "./helpers";
import type { Page } from "@playwright/test";

async function openContact(page: Page, name: string) {
  await page.goto("/contacts");
  await search(page, "Search contacts", name);
  await bodyRows(page).first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function openDeal(page: Page, name: string) {
  await page.goto("/deals");
  await search(page, "Search deals", name);
  await bodyRows(page).first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

const timeline = (page: Page) => page.getByRole("region", { name: "Timeline" });
const followUps = (page: Page) => page.getByRole("region", { name: "Follow-ups" });
const recent = (page: Page) => page.getByRole("region", { name: "Recent activity" });

async function openDashboard(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(followUps(page)).toBeVisible();
}
const firstEntry = (page: Page) => timeline(page).locator("li").first();

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("a note on a contact and a call on a deal go to the top of their timelines (A2, A4, C5)", async ({ page }) => {
  await openContact(page, "Ines Duarte");
  await timeline(page).getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity for Ines Duarte");
  await form.getByRole("radio", { name: "Note" }).click();
  await form.getByRole("textbox", { name: "Description" }).fill("Prefers email over calls");
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Activity logged");
  await expect(firstEntry(page)).toContainText("Prefers email over calls");
  await page.reload();
  await expect(firstEntry(page)).toContainText("Prefers email over calls");

  await openDeal(page, "Fleet tracking pilot");
  await timeline(page).getByRole("button", { name: "Log activity" }).click();
  const call = dialog(page, "Log activity for Fleet tracking pilot");
  await call.getByRole("radio", { name: "Call" }).click();
  await call.getByRole("textbox", { name: "Description" }).fill("Walked through the pilot scope");
  await call.getByLabel(/Follow-up date/).fill(tomorrow());
  await call.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Activity logged");
  await expect(firstEntry(page)).toContainText("Walked through the pilot scope");
  await expect(firstEntry(page)).toContainText("Follow up");

  // The deal's call also shows on its main contact's timeline.
  await page.getByRole("region", { name: "Main contact" }).getByRole("link", { name: "Priya Raman" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Priya Raman" })).toBeVisible();
  await expect(firstEntry(page)).toContainText("Walked through the pilot scope");
  await expect(firstEntry(page)).toContainText("on deal Fleet tracking pilot");
});

test("a stage change shows in the deal's and its main contact's timelines (D12, Concern 10)", async ({ page }) => {
  await openDeal(page, "Fleet tracking pilot");
  await page.getByRole("button", { name: "Edit" }).click();
  const form = dialog(page, "Edit deal");
  await form.getByRole("combobox", { name: "Stage" }).selectOption("qualified");
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Deal saved");
  await expect(firstEntry(page)).toContainText("Moved from New to Qualified");

  await openContact(page, "Priya Raman");
  await expect(firstEntry(page)).toContainText("Moved from New to Qualified");
  await expect(firstEntry(page)).toContainText("on deal Fleet tracking pilot");

  // And at the top of the dashboard's recent activity (H6).
  await openDashboard(page);
  const latest = recent(page).getByTestId("recent-entry").first();
  // "Moved from ● New to ● Qualified" (D12, plan sc5), with the deal and its organization under it.
  await expect(latest).toContainText("Moved from New to Qualified");
  await expect(latest).toContainText("Tidewater Ports");
  await expect(latest.getByRole("link", { name: "Fleet tracking pilot" })).toBeVisible();
});

test("a follow-up shows on the dashboard, and Done there takes it off (H7)", async ({ page }) => {
  await openDeal(page, "Fleet tracking pilot");
  await timeline(page).getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity for Fleet tracking pilot");
  await form.getByRole("radio", { name: "Call" }).click();
  await form.getByRole("textbox", { name: "Description" }).fill("Ask Priya about the pilot depots");
  await form.getByLabel(/Follow-up date/).fill(tomorrow());
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Activity logged");

  await openDashboard(page);
  const item = followUps(page).getByTestId("follow-up").filter({ hasText: "Ask Priya about the pilot depots" });
  await expect(item).toContainText("Tomorrow");
  await expect(item.getByRole("link", { name: "Fleet tracking pilot" })).toBeVisible();
  await expect(recent(page).getByTestId("recent-entry").first()).toContainText("Ask Priya about the pilot depots");

  await item.getByRole("button", { name: "Mark done: Ask Priya about the pilot depots" }).click();
  await expectToast(page, "Follow-up done");
  await expect(item).toHaveCount(0);
  await page.reload();
  await expect(followUps(page).getByTestId("follow-up").first()).toBeVisible();
  await expect(followUps(page).getByText("Ask Priya about the pilot depots")).toHaveCount(0);

  // Done on the dashboard is done in the timeline too.
  await openDeal(page, "Fleet tracking pilot");
  await expect(firstEntry(page).getByRole("checkbox", { name: /^Follow-up on .* done$/ })).toBeChecked();
});

test("an activity can be edited and deleted, with confirmation (A3)", async ({ page }) => {
  await openContact(page, "Ines Duarte");
  await timeline(page).getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity for Ines Duarte");
  await form.getByRole("radio", { name: "Email" }).click();
  await form.getByRole("textbox", { name: "Description" }).fill("Sent the case study");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(firstEntry(page)).toContainText("Sent the case study");

  await firstEntry(page).getByRole("button", { name: /^Edit email/ }).click();
  const edit = dialog(page, "Edit activity");
  await expect(edit.getByRole("radio", { name: "Email" })).toHaveAttribute("aria-checked", "true");
  await edit.getByRole("textbox", { name: "Description" }).fill("Sent the case study and pricing");
  await edit.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Activity saved");
  await page.reload();
  await expect(firstEntry(page)).toContainText("Sent the case study and pricing");

  await firstEntry(page).getByRole("button", { name: /^Delete email/ }).click();
  const confirm = dialog(page, /^Delete the email from/);
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(firstEntry(page)).toContainText("Sent the case study and pricing");

  await firstEntry(page).getByRole("button", { name: /^Delete email/ }).click();
  await dialog(page, /^Delete the email from/).getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Activity deleted");
  await page.reload();
  await expect(timeline(page).getByText("Sent the case study and pricing")).toHaveCount(0);
});

test("a follow-up in a timeline can be marked done, and stays done (A3)", async ({ page }) => {
  await openDeal(page, "District licence");
  await timeline(page).getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity for District licence");
  await form.getByRole("radio", { name: "Call" }).click();
  await form.getByRole("textbox", { name: "Description" }).fill("Check the budget sign-off");
  await form.getByLabel(/Follow-up date/).fill(tomorrow());
  await form.getByRole("button", { name: "Save" }).click();
  await expect(firstEntry(page)).toContainText("Check the budget sign-off");
  await openDashboard(page);
  await expect(followUps(page).getByText("Check the budget sign-off")).toBeVisible();
  await openDeal(page, "District licence");

  const done = firstEntry(page).getByRole("checkbox", { name: /^Follow-up on .* done$/ });
  await expect(done).not.toBeChecked();
  await done.check();
  await expectToast(page, "Follow-up done");
  await page.reload();
  await expect(firstEntry(page).getByRole("checkbox", { name: /^Follow-up on .* done$/ })).toBeChecked();

  // Marked done in the timeline, it's gone from the dashboard.
  await openDashboard(page);
  await expect(followUps(page).getByTestId("follow-up").first()).toBeVisible();
  await expect(followUps(page).getByText("Check the budget sign-off")).toHaveCount(0);
});
