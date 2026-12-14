// Criterion 4: the pipeline board. Cards move by mouse and keyboard, keep their place after a
// reload, totals change on the drop, and Won and Lost apply their rules (P1–P9).
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { bodyRows, columnTexts, dialog, expectToast, money, pick, search, settle } from "./helpers";

// Tall enough that every open column shows all its cards without scrolling.
test.use({ viewport: { width: 1440, height: 1700 } });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function todayText(): string {
  const d = new Date();
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const column = (page: Page, label: string) => page.getByRole("list", { name: `${label} deals` });
const card = (page: Page, label: string, name: string) => column(page, label).getByRole("button", { name: new RegExp(`^${name},`) });

async function names(page: Page, label: string): Promise<string[]> {
  return column(page, label).getByRole("button").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.split(",")[0]));
}

async function header(page: Page, stage: string) {
  return {
    count: Number(await page.getByTestId(`count-${stage}`).innerText()),
    value: money(await page.getByTestId(`value-${stage}`).innerText()),
    expected: money(await page.getByTestId(`expected-${stage}`).innerText()),
  };
}

async function boardTotals(page: Page) {
  const [open, expected] = (await page.getByTestId("board-totals").innerText()).match(/\$[\d,]+/g)!;
  return { open: money(open), expected: money(expected) };
}

/**
 * Drags a card with the mouse so that it lands where `target` is: onto a card takes that
 * card's place, `below` a card goes just after it.
 */
async function drag(page: Page, from: Locator, target: Locator, where: "onto" | "below" = "onto") {
  const a = (await from.boundingBox())!;
  const b = (await target.boundingBox())!;
  const grabX = 24;
  const grabY = 14;
  await page.mouse.move(a.x + grabX, a.y + grabY);
  await page.mouse.down();
  await page.mouse.move(a.x + grabX + 8, a.y + grabY + 8, { steps: 4 });
  const toY = where === "onto" ? b.y + grabY : b.y + b.height + 20 + grabY;
  await page.mouse.move(b.x + grabX, toY, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.move(b.x + grabX + 1, toY, { steps: 2 });
  await page.mouse.up();
}

async function openBoard(page: Page) {
  await page.goto("/pipeline");
  await expect(card(page, "New", "Fleet tracking pilot")).toBeVisible();
  await settle(page);
}

async function reloadBoard(page: Page) {
  await settle(page);
  await page.reload();
  await expect(column(page, "New").locator("li").first()).toBeVisible();
  await settle(page);
}

test("drag to another column: totals change on the drop, the place and stage are kept", async ({ page }) => {
  await openBoard(page);
  const newBefore = await header(page, "new");
  const proposalBefore = await header(page, "proposal");
  const totalsBefore = await boardTotals(page);

  // Hold the save, so what shows on the drop is the board's own doing (P6).
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  await drag(page, card(page, "New", "Fleet tracking pilot"), card(page, "Proposal", "Implementation services"));
  expect(await names(page, "Proposal")).toEqual([
    "Enterprise platform", "Warehouse module", "Fleet tracking pilot", "Implementation services", "Data migration", "Annual renewal",
  ]);
  // $18,000 at 10% becomes $18,000 at 50%.
  await expect.poll(() => header(page, "new")).toEqual({ count: newBefore.count - 1, value: newBefore.value - 18_000, expected: newBefore.expected - 1_800 });
  expect(await header(page, "proposal")).toEqual({ count: proposalBefore.count + 1, value: proposalBefore.value + 18_000, expected: proposalBefore.expected + 9_000 });
  expect(await boardTotals(page)).toEqual({ open: totalsBefore.open, expected: totalsBefore.expected + 7_200 });

  release();
  await reloadBoard(page);
  expect((await names(page, "Proposal"))[2]).toBe("Fleet tracking pilot");
  expect(await names(page, "New")).not.toContain("Fleet tracking pilot");

  await page.goto("/deals");
  await search(page, "Search deals", "Fleet tracking");
  await expect(bodyRows(page)).toHaveCount(1);
  expect(await columnTexts(page, 3)).toEqual(["Proposal"]);
  expect(await columnTexts(page, 5)).toEqual(["50%"]);
});

test("drag within a column to the top, the middle and the bottom; each place survives a reload", async ({ page }) => {
  await openBoard(page);
  expect(await names(page, "Proposal")).toEqual(["Enterprise platform", "Warehouse module", "Implementation services", "Data migration", "Annual renewal"]);

  await drag(page, card(page, "Proposal", "Annual renewal"), card(page, "Proposal", "Enterprise platform"));
  const top = ["Annual renewal", "Enterprise platform", "Warehouse module", "Implementation services", "Data migration"];
  expect(await names(page, "Proposal")).toEqual(top);
  await reloadBoard(page);
  expect(await names(page, "Proposal")).toEqual(top);

  await drag(page, card(page, "Proposal", "Annual renewal"), card(page, "Proposal", "Implementation services"));
  const middle = ["Enterprise platform", "Warehouse module", "Implementation services", "Annual renewal", "Data migration"];
  expect(await names(page, "Proposal")).toEqual(middle);
  await reloadBoard(page);
  expect(await names(page, "Proposal")).toEqual(middle);

  await drag(page, card(page, "Proposal", "Enterprise platform"), card(page, "Proposal", "Data migration"));
  const bottom = ["Warehouse module", "Implementation services", "Annual renewal", "Data migration", "Enterprise platform"];
  expect(await names(page, "Proposal")).toEqual(bottom);
  await reloadBoard(page);
  expect(await names(page, "Proposal")).toEqual(bottom);

  // To the bottom of another column, below its last card.
  await drag(page, card(page, "Qualified", "Store analytics"), card(page, "Negotiation", "Annual subscription"), "below");
  await reloadBoard(page);
  expect(await names(page, "Negotiation")).toEqual(["Platform subscription", "Multi-store rollout", "Implementation", "Annual subscription", "Store analytics"]);
});

test("add a deal from a column: it starts at that stage, at the top", async ({ page }) => {
  await openBoard(page);
  await page.getByRole("button", { name: "Add deal to Qualified" }).click();
  const form = dialog(page, "Add deal");
  await expect(form.getByRole("combobox", { name: "Stage" })).toHaveValue("qualified");
  await expect(form.getByRole("textbox", { name: "Probability (%)" })).toHaveValue("25");
  await form.getByRole("textbox", { name: "Name" }).fill("Harbor expansion");
  await pick(form, page, "Organization", "Tidewater Ports");
  await form.getByRole("textbox", { name: "Value (USD)" }).fill("15000");
  await form.getByRole("button", { name: "Save" }).click();
  await expectToast(page, "Deal added");
  await expect(form).toBeHidden();

  await expect.poll(() => names(page, "Qualified")).toContain("Harbor expansion");
  expect((await names(page, "Qualified"))[0]).toBe("Harbor expansion");
  await reloadBoard(page);
  expect((await names(page, "Qualified"))[0]).toBe("Harbor expansion");
});

test("a late deal shows its banner on the board and its badge in the table", async ({ page }) => {
  await openBoard(page);
  const late = card(page, "New", "Team subscription");
  await expect(late).toHaveAccessibleName(/, late$/);
  await expect(late).toContainText(/Late by \d+ days?/);
  await expect(card(page, "New", "Fleet tracking pilot")).not.toContainText("Late by");

  await page.goto("/deals");
  await search(page, "Search deals", "Team subscription");
  await expect(bodyRows(page).first()).toContainText(/Late · \d+d/);
});

test("drag to Won: the close date is today and the main contact becomes a customer", async ({ page }) => {
  await page.goto("/contacts");
  await search(page, "Search contacts", "Priya Raman");
  expect(await columnTexts(page, 5)).toEqual(["Qualified"]);

  await openBoard(page);
  await drag(page, card(page, "New", "Fleet tracking pilot"), card(page, "Won", "Pilot licence"));
  await expect.poll(() => names(page, "Won")).toContain("Fleet tracking pilot");
  await reloadBoard(page);
  expect((await names(page, "Won"))[0]).toBe("Fleet tracking pilot");

  await page.goto("/deals");
  await search(page, "Search deals", "Fleet tracking");
  expect(await columnTexts(page, 3)).toEqual(["Won"]);
  expect(await columnTexts(page, 5)).toEqual(["100%"]);
  expect(await columnTexts(page, 7)).toEqual([todayText()]);

  await page.goto("/contacts");
  await search(page, "Search contacts", "Priya Raman");
  expect(await columnTexts(page, 5)).toEqual(["Customer"]);
});

test("drag to Lost: a reason can be given, or skipped and the deal stays Lost", async ({ page }) => {
  await openBoard(page);
  await drag(page, card(page, "New", "District licence"), card(page, "Lost", "Enterprise upgrade"));
  const ask = dialog(page, "Why was it lost?");
  await expect(ask).toBeVisible();
  await ask.getByRole("textbox").fill("Went with a cheaper vendor");
  await ask.getByRole("button", { name: "Save reason" }).click();
  await expectToast(page, "Reason saved");
  await expect(ask).toBeHidden();
  await expect(card(page, "Lost", "District licence")).toContainText("Went with a cheaper vendor");

  await card(page, "Lost", "District licence").click();
  await expect(page.getByRole("heading", { level: 1, name: "District licence" })).toBeVisible();
  await expect(page.getByText("Went with a cheaper vendor")).toBeVisible();

  await openBoard(page);
  await drag(page, card(page, "New", "Analytics add-on"), card(page, "Lost", "District licence"));
  await expect(ask).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ask).toBeHidden();
  await reloadBoard(page);
  expect((await names(page, "Lost")).slice(0, 2)).toEqual(["Analytics add-on", "District licence"]);
  await expect(card(page, "Lost", "Analytics add-on")).not.toContainText("“");

  await card(page, "Lost", "Analytics add-on").click();
  await expect(page.getByRole("heading", { level: 1, name: "Analytics add-on" })).toBeVisible();
  await expect(page.getByText("none given. Edit the deal to add one.")).toBeVisible();
});

test("keyboard move: Space picks a card up, the arrows move it, Space drops it", async ({ page }) => {
  await openBoard(page);
  await card(page, "New", "District licence").focus();
  for (const key of ["Space", "ArrowRight", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
  }
  expect((await names(page, "Qualified"))[1]).toBe("District licence");
  await reloadBoard(page);
  expect((await names(page, "Qualified"))[1]).toBe("District licence");

  await card(page, "Qualified", "District licence").focus();
  for (const key of ["Space", "ArrowRight", "ArrowDown", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
  }
  await reloadBoard(page);
  expect((await names(page, "Proposal"))[2]).toBe("District licence");

  // Escape puts it back where it was.
  await card(page, "Proposal", "District licence").focus();
  for (const key of ["Space", "ArrowLeft", "Escape"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
  }
  await reloadBoard(page);
  expect((await names(page, "Proposal"))[2]).toBe("District licence");
});

test("keyboard move into an empty column on a tall window stops there", async ({ page, request }) => {
  const api = "http://127.0.0.1:8100/api";
  const board = await (await request.get(`${api}/pipeline`)).json();
  const qualified = board.columns.find((c: { stage: string }) => c.stage === "qualified");
  for (const deal of qualified.deals)
    await request.post(`${api}/deals/${deal.id}/move`, { data: { stage: "negotiation", index: 0 } });

  await openBoard(page);
  await expect(column(page, "Qualified").locator("li")).toHaveCount(0);
  await card(page, "New", "District licence").focus();
  for (const key of ["Space", "ArrowRight", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
  }
  expect(await names(page, "Qualified")).toEqual(["District licence"]);
  await reloadBoard(page);
  expect(await names(page, "Qualified")).toEqual(["District licence"]);
});
