// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { CONNECTION_MESSAGE } from "../lib/api";
import { formatDate, formatDateTime } from "../lib/dates";
import { mockApi } from "../test-utils";
import { confirm, drawCard, type Card, type DrawContext, type Row } from "./changes";
import { reader } from "./queries";
import { crmRecords, readFrom, TODAY } from "./test-copilot";
import type { ChangeFields, ChangeName, ChangeRequest } from "./tools";

const NOW = new Date("2026-11-05T12:00:00Z");

function context(records: Record<string, unknown> = crmRecords()): DrawContext {
  return { today: TODAY, now: NOW, read: readFrom(records).read };
}

function request<Name extends ChangeName>(name: Name, fields: ChangeFields[Name]) {
  return { name, fields } as ChangeRequest;
}

async function card<Name extends ChangeName>(
  name: Name,
  fields: ChangeFields[Name],
  records?: Record<string, unknown>,
) {
  const drawn = await drawCard(request(name, fields), context(records));
  if (!("card" in drawn)) throw new Error(drawn.reason);
  return drawn.card;
}

async function reason<Name extends ChangeName>(name: Name, fields: ChangeFields[Name]) {
  const drawn = await drawCard(request(name, fields), context());
  return "reason" in drawn ? drawn.reason : undefined;
}

/** Each row as "Label: now → after", or "Label: value" on a new record. */
function lines({ rows, id }: Card) {
  const text = (cell: Row["now"]) => cell?.text ?? "None";
  return rows.map((row) =>
    id === null ? `${row.label}: ${text(row.after)}` : `${row.label}: ${text(row.now)} → ${text(row.after)}`,
  );
}

describe("an organization's card", () => {
  it("shows every field a new one will be given, as it will be saved", async () => {
    const drawn = await card("add_organization", { name: "  Acme ", website: "acme.example", notes: " " });
    expect(drawn).toMatchObject({ title: "Add organization", name: "Acme", href: null, id: null, also: [] });
    expect(lines(drawn)).toEqual(["Name: Acme", "Website: https://acme.example"]);
    expect(drawn.body).toEqual({ name: "Acme", website: "https://acme.example" });
  });

  it("shows only what an edit changes, now and after, with a cleared field as none", async () => {
    const drawn = await card("edit_organization", { id: 1, industry: "Retail", notes: null, name: "Harbor and Pine" });
    expect(drawn).toMatchObject({ title: "Edit organization", name: "Harbor & Pine", href: "/organizations/1" });
    expect(lines(drawn)).toEqual(["Name: Harbor & Pine → Harbor and Pine", "Notes: Pays on time. → None"]);
    expect(drawn.body).toEqual({ name: "Harbor and Pine", notes: null });
  });
});

describe("a contact's card", () => {
  it("fills in the form's status, and names the organization", async () => {
    const drawn = await card("add_contact", { name: "Ana Silva", organization_id: 1, email: "ana@example.com" });
    expect(lines(drawn)).toEqual([
      "Name: Ana Silva",
      "Organization: Harbor & Pine",
      "Email: ana@example.com",
      "Status: Lead",
    ]);
    expect(drawn.body).toEqual({ name: "Ana Silva", organization_id: 1, email: "ana@example.com", status: "lead" });
  });

  it("shows a move to another organization by name", async () => {
    const drawn = await card("edit_contact", { id: 1, organization_id: 2, status: "qualified" });
    expect(lines(drawn)).toEqual(["Organization: Harbor & Pine → Northwind", "Status: Lead → Qualified"]);
    expect(drawn.body).toEqual({ organization_id: 2, status: "qualified" });
  });
});

describe("a deal's card", () => {
  it("fills in the stage, its usual probability and the contact's organization for a new one", async () => {
    const drawn = await card("add_deal", { name: "Spring order", main_contact_id: 2, value: 1200 });
    expect(lines(drawn)).toEqual([
      "Name: Spring order",
      "Organization: Northwind",
      "Main contact: Sam Carter",
      "Stage: New",
      "Value: $1,200",
      "Probability: 5%",
    ]);
    expect(drawn.body).toEqual({
      name: "Spring order",
      organization_id: 2,
      main_contact_id: 2,
      stage: "new",
      value: 1200,
      probability: 5,
    });
    expect(drawn.also).toEqual([]);
  });

  it("dates a new won deal today, and says who becomes a customer", async () => {
    const drawn = await card("add_deal", { name: "Done", organization_id: 1, main_contact_id: 1, stage: "won" });
    expect(drawn.body).toMatchObject({ probability: 100, close_date: TODAY });
    expect(drawn.also).toEqual(["Dana Reyes becomes a customer."]);
  });

  it("still shows a new deal that's missing what the backend asks for", async () => {
    const drawn = await card("add_deal", { name: "No contact", organization_id: 1 });
    expect(drawn.body).toEqual({ name: "No contact", organization_id: 1, stage: "new", probability: 5 });
  });

  it("shows a move's new probability and sends only the stage", async () => {
    const drawn = await card("edit_deal", { id: 1, stage: "negotiation" });
    expect(drawn).toMatchObject({ title: "Edit deal", name: "Harbor renewal", href: "/deals/1", also: [] });
    expect(lines(drawn)).toEqual(["Stage: Proposal → Negotiation", "Probability: 40% → 70%"]);
    expect(drawn.rows[0].after).toEqual({ text: "Negotiation", stage: "negotiation" });
    expect(drawn.rows[1].after).toEqual({ text: "70%", figure: true });
    expect(drawn.body).toEqual({ stage: "negotiation" });
  });

  it("shows a win's close date and new customer", async () => {
    const drawn = await card("edit_deal", { id: 1, stage: "won" });
    expect(lines(drawn)).toEqual([
      "Stage: Proposal → Won",
      "Probability: 40% → 100%",
      `Close date: ${formatDate("2026-12-18")} → ${formatDate(TODAY)}`,
    ]);
    expect(drawn.also).toEqual(["Dana Reyes becomes a customer."]);
    expect(drawn.body).toEqual({ stage: "won" });
  });

  it("dates a loss today, with nobody becoming a customer", async () => {
    const drawn = await card("edit_deal", { id: 1, stage: "lost" });
    expect(lines(drawn)).toContain(`Close date: ${formatDate("2026-12-18")} → ${formatDate(TODAY)}`);
    expect(drawn.also).toEqual([]);
  });

  it("says a won deal's new main contact becomes a customer", async () => {
    const drawn = await card("edit_deal", { id: 2, main_contact_id: 1 });
    expect(lines(drawn)).toEqual(["Main contact: Sam Carter → Dana Reyes"]);
    expect(drawn.also).toEqual(["Dana Reyes becomes a customer."]);
  });

  it("sends a date or probability asked for with a move even when the deal has it already", async () => {
    const drawn = await card("edit_deal", { id: 1, stage: "won", close_date: "2026-12-18", probability: 40 });
    expect(drawn.body).toEqual({ stage: "won", close_date: "2026-12-18", probability: 40 });
    expect(lines(drawn)).toEqual(["Stage: Proposal → Won"]);
  });

  it("changes the value and name without touching the stage", async () => {
    const drawn = await card("edit_deal", { id: 1, value: 50000, stage: "proposal", name: "Renewal" });
    expect(lines(drawn)).toEqual(["Name: Harbor renewal → Renewal", "Value: $48,000 → $50,000"]);
    expect(drawn.body).toEqual({ name: "Renewal", value: 50000 });
  });
});

describe("an activity's card", () => {
  it("shows what it's on and the time a new one is logged at", async () => {
    const drawn = await card("add_activity", { deal_id: 1, description: "Called back" });
    expect(drawn).toMatchObject({ title: "Add activity", name: "Harbor renewal", href: "/deals/1" });
    expect(lines(drawn)).toEqual([
      "Deal: Harbor renewal",
      "Type: Note",
      `When: ${formatDateTime(NOW.toISOString())}`,
      "Description: Called back",
    ]);
    expect(drawn.body).toEqual({
      deal_id: 1,
      type: "note",
      occurred_at: NOW.toISOString(),
      description: "Called back",
    });
  });

  it("reads a time as the person's own, and leaves a follow-up unticked", async () => {
    const drawn = await card("add_activity", {
      contact_id: 1,
      type: "email",
      description: "Sent the price list",
      occurred_at: "2026-11-04T09:15",
      follow_up_date: "2026-11-09",
    });
    expect(drawn.body).toMatchObject({
      contact_id: 1,
      occurred_at: new Date(2026, 10, 4, 9, 15).toISOString(),
      follow_up_date: "2026-11-09",
      follow_up_done: false,
    });
    expect(lines(drawn)).toContain("Done: No");
    expect(drawn.href).toBe("/contacts/1");
  });

  it("ticks a follow-up done, on the page of what it's about", async () => {
    const drawn = await card("edit_activity", { id: 5, follow_up_done: true });
    expect(drawn).toMatchObject({ title: "Edit activity", name: "Harbor renewal", href: "/deals/1" });
    expect(lines(drawn)).toEqual(["Done: No → Yes"]);
    expect(drawn.body).toEqual({ follow_up_done: true });
  });

  it("can't tick done an activity that has no follow-up, as the form can't", async () => {
    const records = crmRecords();
    Object.assign(records["/activities/5"], { follow_up_date: null });
    const drawn = await drawCard(request("edit_activity", { id: 5, follow_up_done: true }), context(records));
    expect(drawn).toEqual({ reason: "The activity has no follow-up date, so it can't be marked done." });
  });

  it("ticks done a follow-up given its date in the same change", async () => {
    const records = crmRecords();
    Object.assign(records["/activities/5"], { follow_up_date: null });
    const fields = { id: 5, follow_up_date: "2026-11-09", follow_up_done: true };
    const drawn = await card("edit_activity", fields, records);
    expect(drawn.body).toEqual({ follow_up_date: "2026-11-09", follow_up_done: true });
  });

  it.each(["2026-11-04T09", "20261104T0900", "2026-11-04T0900"])(
    "reads a time written as %s, rather than failing to draw the card",
    async (occurred_at) => {
      const drawn = await card("edit_activity", { id: 5, occurred_at });
      expect(drawn.body).toEqual({ occurred_at: new Date(2026, 10, 4, 9).toISOString() });
    },
  );

  it("takes a time in the same minute as the same time", async () => {
    const shown = new Date("2026-11-01T15:30:00Z");
    const same = `${shown.getFullYear()}-11-01T${String(shown.getHours()).padStart(2, "0")}:${String(shown.getMinutes()).padStart(2, "0")}`;
    expect(await reason("edit_activity", { id: 5, occurred_at: same })).toBe(
      "The activity on Harbor renewal is already that way, so there's nothing to change.",
    );
  });

  it("unticks a follow-up whose date is cleared", async () => {
    const records = crmRecords();
    records["/activities/5"].follow_up_done = true;
    const drawn = await card("edit_activity", { id: 5, follow_up_date: null }, records);
    expect(drawn.body).toEqual({ follow_up_date: null, follow_up_done: false });
  });
});

describe("no card", () => {
  it.each<[string, ChangeName, object, string]>([
    ["an edit that changes nothing", "edit_deal", { id: 1, stage: "proposal", value: 48000 }, "already that way"],
    ["an edit of a record that isn't there", "edit_contact", { id: 99, name: "X" }, "couldn't be drawn"],
    ["a link to a record that isn't there", "edit_deal", { id: 1, main_contact_id: 99 }, "no contact with id 99"],
    ["an activity on a deal that isn't there", "add_activity", { deal_id: 99 }, "no deal with id 99"],
  ])("is drawn for %s, and the model is told", async (_what, name, fields, said) => {
    expect(await reason(name, fields as never)).toContain(said);
  });
});

describe("confirming", () => {
  const saved = { status: 201, body: { id: 42 } };
  const routes = {
    "POST /organizations": () => saved,
    "POST /contacts": () => saved,
    "POST /deals": () => saved,
    "POST /activities": () => saved,
    "PATCH /organizations/1": () => saved,
    "PATCH /contacts/1": () => saved,
    "PATCH /deals/1": () => saved,
    "PATCH /activities/5": () => saved,
  };

  it.each<[ChangeName, object, string]>([
    ["add_organization", { name: "Acme" }, "POST /organizations"],
    ["edit_organization", { id: 1, name: "Acme" }, "PATCH /organizations/1"],
    ["add_contact", { name: "Ana", organization_id: 1 }, "POST /contacts"],
    ["edit_contact", { id: 1, job_title: "Buyer" }, "PATCH /contacts/1"],
    ["add_deal", { name: "New", main_contact_id: 1, value: 5 }, "POST /deals"],
    ["edit_deal", { id: 1, stage: "negotiation" }, "PATCH /deals/1"],
    ["add_activity", { deal_id: 1, description: "Hi" }, "POST /activities"],
    ["edit_activity", { id: 5, type: "note" }, "PATCH /activities/5"],
  ])("sends what the card of %s shows", async (name, fields, sent) => {
    const calls = mockApi(routes);
    const drawn = await card(name, fields as never);
    expect(await confirm(drawn, context())).toEqual({ kind: "saved", id: 42 });
    const [method, path] = sent.split(" ");
    expect(calls).toEqual([{ method, path, body: drawn.body }]);
  });

  it("sends the time a new activity's card showed, however late it's confirmed", async () => {
    const calls = mockApi(routes);
    const drawn = await card("add_activity", { deal_id: 1, description: "Hi" });
    await confirm(drawn, { ...context(), now: new Date("2026-11-05T13:00:00Z") });
    expect(calls[0].body).toMatchObject({ occurred_at: NOW.toISOString() });
  });

  it("saves nothing when a value the card shows has changed since, and asks again with the new one", async () => {
    const calls = mockApi(routes);
    const records = crmRecords();
    const drawn = await card("edit_deal", { id: 1, stage: "negotiation" }, records);
    records["/deals/1"].stage = "qualified";
    records["/deals/1"].probability = 20;
    const outcome = await confirm(drawn, context(records));
    expect(outcome.kind).toBe("changed");
    if (outcome.kind !== "changed") return;
    expect(lines(outcome.card)).toEqual(["Stage: Qualified → Negotiation", "Probability: 20% → 70%"]);
    expect(calls).toEqual([]);
  });

  it("drops a card whose change someone has made already", async () => {
    const calls = mockApi(routes);
    const records = crmRecords();
    const drawn = await card("edit_organization", { id: 1, name: "Acme" }, records);
    records["/organizations/1"].name = "Acme";
    expect(await confirm(drawn, context(records))).toEqual({
      kind: "dropped",
      message: "Acme is already that way, so there's nothing to change.",
    });
    expect(calls).toEqual([]);
  });

  it.each<[ChangeName, object, string, string]>([
    ["edit_deal", { id: 1, value: 1 }, "/deals/1", "This deal no longer exists"],
    ["edit_contact", { id: 1, name: "X" }, "/contacts/1", "This contact no longer exists"],
    ["edit_activity", { id: 5, type: "note" }, "/activities/5", "This activity no longer exists"],
  ])("says when the record of %s has gone", async (name, fields, path, message) => {
    const calls = mockApi(routes);
    const records: Record<string, unknown> = crmRecords();
    const drawn = await card(name, fields as never, records);
    delete records[path];
    expect(await confirm(drawn, context(records))).toEqual({ kind: "dropped", message });
    expect(calls).toEqual([]);
  });

  it("gives the backend's message when it refuses, and saves once at most", async () => {
    const fields = { main_contact_id: "Choose a main contact", value: "Enter a value" };
    const calls = mockApi({ "POST /deals": () => ({ status: 422, body: { detail: "Check the form.", fields } }) });
    const drawn = await card("add_deal", { name: "Loose", organization_id: 1 });
    expect(await confirm(drawn, context())).toEqual({
      kind: "refused",
      message: "Choose a main contact Enter a value",
    });
    expect(calls).toHaveLength(1);
  });

  it("isn't refused by a lost connection, whether it goes while saving or reading", async () => {
    mockApi(routes);
    const drawn = await card("edit_deal", { id: 1, value: 1 });
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    const unsent = { kind: "unsent", message: CONNECTION_MESSAGE };
    expect(await confirm(drawn, context())).toEqual(unsent);
    const offline = { today: TODAY, now: NOW, read: reader(new AbortController().signal) };
    expect(await confirm(drawn, offline)).toEqual(unsent);
  });
});
