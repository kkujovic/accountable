import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { PipelinePage } from "../../pages/PipelinePage";
import { fakeApi, renderWithApp, type Call } from "../../test/render";
import { META } from "../../test/fixtures";
import type { Deal, Pipeline, StageKey } from "../../lib/types";
import { boardTotals } from "./boardState";

function deal(id: number, name: string, stage: StageKey, dollars: number): Deal {
  const probability = META.stages.find((s) => s.key === stage)!.probability;
  const value_cents = dollars * 100;
  return {
    id,
    name,
    stage,
    value_cents,
    probability,
    expected_cents: (value_cents * probability) / 100,
    organization_id: 1,
    organization_name: "Acme Corp",
    main_contact_id: null,
    main_contact_name: null,
    close_date: "2099-01-31",
    lost_reason: null,
    position: 0,
    is_late: false,
    days_late: 0,
    created_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-01T10:00:00Z",
    created_by: null,
    updated_by: null,
  };
}

function board(): Pipeline {
  const byStage: Partial<Record<StageKey, Deal[]>> = {
    new: [deal(1, "Alpha rollout", "new", 10_000), deal(2, "Beta licence", "new", 20_000)],
    qualified: [deal(3, "Gamma pilot", "qualified", 5_000)],
  };
  const columns = META.stages.map((s) => {
    const deals = (byStage[s.key] ?? []).map((d, position) => ({ ...d, position }));
    return {
      stage: s.key,
      label: s.label,
      is_open: s.is_open,
      deals,
      count: deals.length,
      value_cents: deals.reduce((a, d) => a + d.value_cents, 0),
      expected_cents: deals.reduce((a, d) => a + d.expected_cents, 0),
    };
  });
  return { columns, totals: boardTotals(columns) };
}

// jsdom has no layout. Give each column and card a box from its place on the board, so the
// keyboard sensor can find the next column: columns 200px apart, cards 110px apart.
function layOut(this: Element): DOMRect {
  const box = (x: number, y: number, width: number, height: number) =>
    ({
      x,
      y,
      left: x,
      top: y,
      width,
      height,
      right: x + width,
      bottom: y + height,
      toJSON: () => ({}),
    }) as DOMRect;
  const list = this.closest("[data-stage-index]");
  if (!list) return box(0, 0, 180, 100);
  const left = Number(list.getAttribute("data-stage-index")) * 200;
  if (this === list) return box(left, 100, 180, 600);
  const card = this.closest("[data-deal-id]");
  const place = card ? Array.from(list.children).indexOf(card) : 0;
  return box(left, 100 + place * 110, 180, 100);
}

function header(stage: StageKey) {
  return {
    count: screen.getByTestId(`count-${stage}`).textContent,
    value: screen.getByTestId(`value-${stage}`).textContent,
    expected: screen.getByTestId(`expected-${stage}`).textContent,
  };
}
const names = (label: string) =>
  within(screen.getByRole("list", { name: `${label} deals` }))
    .queryAllByRole("button")
    .map((b) => b.getAttribute("aria-label")!.split(",")[0]);

async function press(code: string) {
  fireEvent.keyDown(document.activeElement!, { code, key: code === "Space" ? " " : code });
  // The keyboard sensor starts listening on the next tick.
  await act(() => new Promise((r) => setTimeout(r, 0)));
}

/** A move whose reply waits until the test lets it go. */
function heldMove() {
  let release!: (reply: { status: number; body?: unknown }) => void;
  const reply = new Promise<{ status: number; body?: unknown }>((r) => (release = r));
  return { reply, release };
}

async function renderBoard(onMove: (call: Call) => Promise<{ status: number; body?: unknown }>) {
  const gets: Record<string, unknown> = { "/meta": META, "/pipeline": board() };
  const api = fakeApi(gets, (call) => (call.path.endsWith("/move") ? onMove(call) : undefined));
  renderWithApp(<PipelinePage />, { route: "/pipeline" });
  await screen.findByRole("button", { name: /^Alpha rollout/ });
  // From here on the board can't be fetched again, so what shows is the cache's own doing.
  delete gets["/pipeline"];
  return api;
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(layOut);
});
afterEach(() => vi.restoreAllMocks());

async function moveAlphaRight() {
  screen.getByRole("button", { name: /^Alpha rollout/ }).focus();
  await press("Space");
  await press("ArrowRight");
  await press("Space");
}

test("a keyboard move updates the column totals before the server replies (P6, P9)", async () => {
  const held = heldMove();
  const api = await renderBoard(() => held.reply);
  expect(header("new")).toEqual({ count: "2", value: "$30,000", expected: "$3,000 expected" });
  expect(header("qualified")).toEqual({ count: "1", value: "$5,000", expected: "$1,250 expected" });

  await moveAlphaRight();

  expect(api.writes()).toEqual([
    { method: "POST", path: "/deals/1/move", body: { stage: "qualified", index: 0 } },
  ]);
  // The server hasn't answered, and the board already shows the move.
  expect(names("Qualified")).toEqual(["Alpha rollout", "Gamma pilot"]);
  expect(names("New")).toEqual(["Beta licence"]);
  // The cache is written once the board's own queries are cancelled, a moment after the drop.
  await waitFor(() =>
    expect(header("new")).toEqual({ count: "1", value: "$20,000", expected: "$2,000 expected" }),
  );
  expect(header("qualified")).toEqual({
    count: "2",
    value: "$15,000",
    expected: "$3,750 expected",
  });
  expect(screen.getByTestId("board-totals")).toHaveTextContent(
    "$35,000 USD open, $5,750 USD expected.",
  );

  await act(async () =>
    held.release({ status: 200, body: { ...deal(1, "Alpha rollout", "qualified", 10_000) } }),
  );
});

test("a failed save puts the card back and says so (P6)", async () => {
  const held = heldMove();
  await renderBoard(() => held.reply);
  await moveAlphaRight();
  expect(names("Qualified")).toEqual(["Alpha rollout", "Gamma pilot"]);
  await waitFor(() => expect(header("qualified").count).toBe("2"));

  await act(async () => held.release({ status: 500, body: { detail: "Server error" } }));

  await waitFor(() => expect(names("New")).toEqual(["Alpha rollout", "Beta licence"]));
  expect(names("Qualified")).toEqual(["Gamma pilot"]);
  expect(header("new")).toEqual({ count: "2", value: "$30,000", expected: "$3,000 expected" });
  expect(header("qualified")).toEqual({ count: "1", value: "$5,000", expected: "$1,250 expected" });
  expect(
    await screen.findByText("The move wasn't saved, so the card went back."),
  ).toBeInTheDocument();
});

test("Up and Down move a card within its column, and Escape cancels", async () => {
  const api = await renderBoard(async () => ({ status: 200, body: {} }));
  screen.getByRole("button", { name: /^Alpha rollout/ }).focus();
  await press("Space");
  await press("ArrowDown");
  await press("Escape");
  expect(names("New")).toEqual(["Alpha rollout", "Beta licence"]);
  expect(api.writes()).toEqual([]);

  screen.getByRole("button", { name: /^Alpha rollout/ }).focus();
  await press("Space");
  await press("ArrowDown");
  await press("Space");
  expect(names("New")).toEqual(["Beta licence", "Alpha rollout"]);
  expect(api.writes()).toEqual([
    { method: "POST", path: "/deals/1/move", body: { stage: "new", index: 1 } },
  ]);
});
