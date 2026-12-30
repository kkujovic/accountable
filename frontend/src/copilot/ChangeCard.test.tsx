import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { user } from "../test-utils";
import { ChangeCard } from "./ChangeCard";
import type { Card } from "./changes";
import { CHANGED_SINCE, type CardEntry } from "./conversation";

const MOVE: Card = {
  request: { name: "edit_deal", fields: { id: 1, stage: "negotiation" } },
  title: "Edit deal",
  kind: "deal",
  id: 1,
  name: "Northwind rollout",
  href: "/deals/1",
  rows: [
    {
      label: "Stage",
      now: { text: "Proposal", stage: "proposal" },
      after: { text: "Negotiation", stage: "negotiation" },
    },
    { label: "Probability", now: { text: "40%", figure: true }, after: { text: "70%", figure: true } },
    { label: "Name", now: null, after: { text: "Rollout" } },
  ],
  also: ["Dana Reyes becomes a customer."],
  body: { stage: "negotiation" },
};

function show(entry: Partial<CardEntry> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <MemoryRouter>
      <ChangeCard
        entry={{ kind: "card", id: 1, card: MOVE, status: "waiting", ...entry }}
        stageChip={(stage) => <span data-testid="chip">{stage}</span>}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    </MemoryRouter>,
  );
  return { onConfirm, onCancel, card: screen.getByRole("article") };
}

const buttons = () => screen.queryAllByRole("button").map((button) => button.textContent);
const cells = (row: string) => [...screen.getByRole("row", { name: new RegExp(`^${row}`) }).children];
const texts = (row: string) => cells(row).map((cell) => cell.textContent);

describe("a change card waiting", () => {
  it("names the change and the record, which links to its page", () => {
    const { card } = show();
    expect(card.getAttribute("aria-label")).toBe("Edit deal Northwind rollout");
    expect(within(card).getByText("Edit deal")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Northwind rollout" }).getAttribute("href")).toBe("/deals/1");
  });

  it("shows each field now and after, figures in the mono font and a stage as its chip", () => {
    show();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Field", "Now", "After"]);
    expect(texts("Stage")).toEqual(["Stage", "proposal", "negotiation"]);
    expect(screen.getAllByTestId("chip")).toHaveLength(2);
    expect(cells("Probability")[2].firstElementChild!.className).toBe("num");
    expect(texts("Name")).toEqual(["Name", "None", "Rollout"]);
    expect(screen.getByText("Dana Reyes becomes a customer.")).toBeTruthy();
  });

  it("shows a new record's fields and values, with no page to link to yet", () => {
    show({ card: { ...MOVE, id: null, href: null, title: "Add deal", rows: MOVE.rows.slice(1) } });
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Field", "Value"]);
    expect(texts("Probability")).toEqual(["Probability", "70%"]);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it.each([
    ["Confirm", "onConfirm"],
    ["Cancel", "onCancel"],
  ] as const)("does what %s says, keeping the focus on the card as its buttons go", async (name, told) => {
    const shown = show();
    await user().click(screen.getByRole("button", { name }));
    expect(shown[told]).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(shown.card);
  });

  it("doesn't take the focus by appearing", () => {
    show();
    expect(document.activeElement).toBe(document.body);
  });

  it("says when the record has changed since, and asks again", () => {
    show({ note: CHANGED_SINCE });
    expect(screen.getByText(CHANGED_SINCE)).toBeTruthy();
    expect(buttons()).toEqual(["Confirm", "Cancel"]);
  });

  it("can't be pressed again while it saves", () => {
    show({ status: "saving" });
    expect(screen.getAllByRole("button").map((button) => button.hasAttribute("disabled"))).toEqual([true, true]);
  });
});

describe("a settled card", () => {
  it.each<[Partial<CardEntry>, string]>([
    [{ status: "saved" }, "Saved."],
    [{ status: "cancelled" }, "Cancelled. Nothing was saved."],
    [{ status: "refused", note: "Choose a main contact" }, "Choose a main contact"],
    [{ status: "dropped", note: "This deal no longer exists" }, "This deal no longer exists"],
  ])("has a line in place of its buttons: %o", (entry, line) => {
    show(entry);
    expect(screen.getByText(line)).toBeTruthy();
    expect(buttons()).toEqual([]);
  });
});
