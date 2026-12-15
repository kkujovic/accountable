// Criterion 11: every organization, contact, deal and activity shows who added it, and a
// record changed by a second person shows them as the one who last changed it (U7, U8).
import type { Page } from "@playwright/test";
import { API, RILEY, SAM, test, expect } from "./fixtures";
import { dialog, expectToast, signInAs } from "./helpers";

const SAMPLE_TEAM = /Rowan Achebe|Freya Lindgren|Kai Moreno/;

/** The value beside a label in a record page's header card. */
const fact = (page: Page, label: string) =>
  page.locator("dt", { hasText: new RegExp(`^${label}$`) }).locator("xpath=following-sibling::dd[1]");
const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test("sample records and activities show who on the team added them", async ({ page }) => {
  for (const [path, name] of [
    ["/organizations/1", "Tidewater Ports"],
    ["/contacts/1", "Priya Raman"],
    ["/deals/1", "Fleet tracking pilot"],
  ]) {
    await page.goto(path);
    await expect(title(page, name)).toBeVisible();
    await expect(fact(page, "Added by")).toContainText(SAMPLE_TEAM);
  }
  await page.goto("/");
  const recent = page.getByRole("region", { name: "Recent activity" });
  await expect(recent.getByRole("img", { name: SAMPLE_TEAM }).first()).toBeVisible();
});

test("a record Riley adds shows Riley; after Sam edits it, it shows Sam as last changed by", async ({
  page,
  request,
  browser,
}) => {
  const created = await request.post(`${API}/organizations`, { data: { name: "Harbor Analytics" } });
  expect(created.ok()).toBeTruthy();
  const { id } = await created.json();

  await page.goto(`/organizations/${id}`);
  await expect(fact(page, "Added by")).toContainText(RILEY.name);
  await expect(fact(page, "Added by").getByRole("img", { name: RILEY.name })).toHaveText(RILEY.initials);
  await expect(page.locator("dt", { hasText: "Last changed by" })).toHaveCount(0);

  const samsContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const samsPage = await samsContext.newPage();
  await samsPage.goto(`/organizations/${id}`);
  await signInAs(samsPage, SAM);
  await expect(title(samsPage, "Harbor Analytics")).toBeVisible();
  await samsPage.getByRole("button", { name: "Edit" }).click();
  const edit = dialog(samsPage, "Edit organization");
  await edit.getByRole("textbox", { name: "Industry" }).fill("Data services");
  await edit.getByRole("button", { name: "Save" }).click();
  await expectToast(samsPage, "Organization saved");
  await samsContext.close();

  await page.reload();
  await expect(fact(page, "Added by")).toContainText(RILEY.name);
  await expect(fact(page, "Last changed by")).toContainText(SAM.name);
});

test("a new activity shows Riley's badge in the timeline and in recent activity", async ({ page }) => {
  await page.goto("/deals/1");
  await expect(title(page, "Fleet tracking pilot")).toBeVisible();
  const timeline = page.getByRole("region", { name: "Timeline" });
  await timeline.getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity for Fleet tracking pilot");
  await form.getByRole("radio", { name: "Call" }).click();
  await form.getByRole("textbox", { name: "Description" }).fill("Riley checked in on the pilot");
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Activity logged");

  const entry = timeline.locator("li").first();
  await expect(entry).toContainText("Riley checked in on the pilot");
  await expect(entry.getByRole("img", { name: RILEY.name })).toHaveText(RILEY.initials);

  await page.goto("/");
  const recent = page.getByRole("region", { name: "Recent activity" }).getByTestId("recent-entry").first();
  await expect(recent).toContainText("Riley checked in on the pilot");
  await expect(recent.getByRole("img", { name: RILEY.name })).toBeVisible();
});
