import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PipelinePage } from "../../pages/PipelinePage";
import {
  card,
  cardNames,
  mockBoardLayout,
  moveByKeyboard,
  pointerDown,
  pointerMove,
  pointerUp,
  press,
} from "../../test/dashboardBoard";
import { makePipeline, stageDeal } from "../../test/dashboardData";
import { META } from "../../test/fixtures";
import { fakeApi, renderWithApp } from "../../test/render";

type Reply = { status: number; body?: unknown };

const DEALS = [
  stageDeal(1, "Alpha", "new", 1_000),
  stageDeal(2, "Bravo", "new", 2_000),
  stageDeal(3, "Charlie", "new", 3_000),
  stageDeal(4, "Delta", "qualified", 4_000),
  stageDeal(5, "Echo", "negotiation", 5_000),
];

async function openBoard(onWrite: () => Reply | Promise<Reply> | undefined = () => undefined) {
  const gets: Record<string, unknown> = { "/meta": META, "/pipeline": makePipeline(DEALS) };
  const api = fakeApi(gets, onWrite);
  renderWithApp(<PipelinePage />, { route: "/pipeline" });
  await screen.findByRole("button", { name: /^Alpha/ });
  // The board can't be fetched again, so it keeps showing the move.
  delete gets["/pipeline"];
  return api;
}

const movesOf = (api: Awaited<ReturnType<typeof openBoard>>) =>
  api.writes().map((call) => ({ path: call.path, body: call.body }));

const announced = () => screen.getByRole("status").textContent;

function held() {
  let release!: (reply: Reply) => void;
  const reply = new Promise<Reply>((resolve) => (release = resolve));
  return { reply, release };
}

beforeEach(() => mockBoardLayout());
afterEach(() => vi.restoreAllMocks());

test("each step of a keyboard move is announced (P9)", async () => {
  await openBoard();
  card("Alpha").focus();

  await press("Space");
  expect(announced()).toContain("Alpha");

  await press("ArrowRight");
  expect(announced()).toBe("Alpha is over Qualified.");

  await press("Space");
  expect(announced()).toBe("Alpha dropped in Qualified.");
});

test("cancelling a move puts the card back and says so (P9)", async () => {
  const api = await openBoard();
  card("Alpha").focus();

  await press("Space");
  await press("ArrowRight");
  await press("Escape");

  expect(cardNames("New")).toEqual(["Alpha", "Bravo", "Charlie"]);
  expect(announced()).toContain("cancelled");
  expect(movesOf(api)).toEqual([]);
});

test("Right past the end of a shorter column puts the card last (P9)", async () => {
  const api = await openBoard();

  await moveByKeyboard("Charlie", "ArrowRight");

  expect(cardNames("Qualified")).toEqual(["Delta", "Charlie"]);
  expect(movesOf(api)).toEqual([{ path: "/deals/3/move", body: { stage: "qualified", index: 1 } }]);
});

test("Right goes on into an empty column (P9)", async () => {
  const api = await openBoard();

  await moveByKeyboard("Delta", "ArrowRight");

  expect(cardNames("Proposal")).toEqual(["Delta"]);
  expect(movesOf(api)).toEqual([{ path: "/deals/4/move", body: { stage: "proposal", index: 0 } }]);
});

test("Right stops at an empty column that reaches far down the window (P9)", async () => {
  mockBoardLayout({ columnHeight: 900 });
  await openBoard();

  await moveByKeyboard("Delta", "ArrowRight");

  expect(cardNames("Proposal")).toEqual(["Delta"]);
});

test("Left goes to the column before, at the same place (P9)", async () => {
  const api = await openBoard();

  await moveByKeyboard("Delta", "ArrowLeft");

  expect(cardNames("New")).toEqual(["Delta", "Alpha", "Bravo", "Charlie"]);
  expect(movesOf(api)).toEqual([{ path: "/deals/4/move", body: { stage: "new", index: 0 } }]);
});

test("Left from the first column goes nowhere", async () => {
  const api = await openBoard();

  await moveByKeyboard("Alpha", "ArrowLeft");

  expect(cardNames("New")).toEqual(["Alpha", "Bravo", "Charlie"]);
  expect(movesOf(api)).toEqual([]);
});

test("while searching, a card lands just before the card it's dropped above (P10)", async () => {
  const api = await openBoard();
  // "a" hides Echo and keeps Alpha, Bravo, Charlie and Delta.
  await userEvent.type(screen.getByRole("searchbox", { name: "Search deals" }), "a");

  await moveByKeyboard("Delta", "ArrowLeft");

  expect(movesOf(api)).toEqual([{ path: "/deals/4/move", body: { stage: "new", index: 0 } }]);
});

test("while searching, a card dropped after the last one shown lands after it (P10)", async () => {
  const api = await openBoard();
  await userEvent.type(screen.getByRole("searchbox", { name: "Search deals" }), "brav");

  card("Bravo").focus();
  await press("Space");
  await press("ArrowRight");
  await press("Space");

  // Qualified shows nothing, so the card goes to the top of it.
  expect(movesOf(api)).toEqual([{ path: "/deals/2/move", body: { stage: "qualified", index: 0 } }]);
});

async function dragToLost(onWrite: () => Reply | Promise<Reply> | undefined) {
  const api = await openBoard(onWrite);
  await moveByKeyboard("Echo", "ArrowRight", "ArrowRight");
  return api;
}

const reasonDialog = () => screen.findByRole("dialog", { name: "Why was it lost?" });

test("a move to Lost asks why, and Save reason waits for the move (P4, D11)", async () => {
  const move = held();
  let writes = 0;
  const api = await dragToLost(() => (++writes === 1 ? move.reply : undefined));
  const user = userEvent.setup();

  const dialog = await reasonDialog();
  await user.type(within(dialog).getByRole("textbox", { name: "Lost reason" }), "No budget");
  expect(within(dialog).getByRole("button", { name: "Save reason" })).toBeDisabled();

  await act(async () => move.release({ status: 200, body: {} }));
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Save reason" })).toBeEnabled(),
  );
  await user.click(within(dialog).getByRole("button", { name: "Save reason" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(movesOf(api)).toEqual([
    { path: "/deals/5/move", body: { stage: "lost", index: 0 } },
    { path: "/deals/5", body: { lost_reason: "No budget" } },
  ]);
});

test("the reason dialog can be skipped", async () => {
  await dragToLost(() => ({ status: 200, body: {} }));
  const user = userEvent.setup();

  await user.click(within(await reasonDialog()).getByRole("button", { name: "Skip" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(cardNames("Lost")).toEqual(["Echo"]);
});

test("the reason dialog closes if the move to Lost fails (P4, P6)", async () => {
  const move = held();
  await dragToLost(() => move.reply);
  await reasonDialog();

  await act(async () => move.release({ status: 500, body: {} }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(cardNames("Negotiation")).toEqual(["Echo"]);
});

// With the mouse: columns are 200px apart, and cards in them 110px apart from y=100.
test("dragging a card onto another column moves it there (P3)", async () => {
  const api = await openBoard();

  await pointerDown("Alpha", 90, 150);
  await pointerMove(90, 170);
  await pointerMove(290, 150);
  await pointerMove(292, 150);
  await pointerUp();

  expect(cardNames("Qualified")).toEqual(["Alpha", "Delta"]);
  expect(movesOf(api)).toEqual([{ path: "/deals/1/move", body: { stage: "qualified", index: 0 } }]);
});

test("dragging onto the lower half of a card drops after it (P3)", async () => {
  const api = await openBoard();

  await pointerDown("Alpha", 90, 150);
  await pointerMove(90, 170);
  await pointerMove(290, 230);
  await pointerMove(292, 230);
  await pointerUp();

  expect(cardNames("Qualified")).toEqual(["Delta", "Alpha"]);
  expect(movesOf(api)).toEqual([{ path: "/deals/1/move", body: { stage: "qualified", index: 1 } }]);
});

test("a card can be dropped on an empty column, and between columns it stays (P3)", async () => {
  const api = await openBoard();

  await pointerDown("Alpha", 90, 150);
  await pointerMove(90, 170);
  await pointerMove(490, 400);
  await pointerMove(492, 400);
  // The gap between Proposal (400 to 580) and Negotiation (600 to 780).
  await pointerMove(590, 400);
  await pointerUp();

  expect(cardNames("Proposal")).toEqual(["Alpha"]);
  expect(movesOf(api)).toEqual([{ path: "/deals/1/move", body: { stage: "proposal", index: 0 } }]);
});

test("dragging a card down its column changes its place (P3)", async () => {
  const api = await openBoard();

  await pointerDown("Alpha", 90, 150);
  await pointerMove(90, 170);
  await pointerMove(90, 370);
  await pointerMove(90, 372);
  await pointerUp();

  expect(cardNames("New")).toEqual(["Bravo", "Charlie", "Alpha"]);
  expect(movesOf(api)).toEqual([{ path: "/deals/1/move", body: { stage: "new", index: 2 } }]);
});
