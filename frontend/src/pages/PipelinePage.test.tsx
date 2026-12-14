import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makePipeline, stageDeal } from "../test/dashboardData";
import { CONTACTS, META, ORGANIZATIONS } from "../test/fixtures";
import { card, cardNames } from "../test/dashboardBoard";
import { currentLocation, fakeApi, renderWithApp } from "../test/render";
import { PipelinePage } from "./PipelinePage";

const DEALS = [
  stageDeal(1, "Alpha rollout", "new", 10_000, {
    main_contact_id: 2,
    main_contact_name: "Ben Cole",
    close_date: "2027-02-15",
  }),
  stageDeal(2, "Beta licence", "proposal", 20_000, {
    organization_id: null,
    organization_name: null,
    is_late: true,
    days_late: 3,
    close_date: "2026-12-11",
  }),
  stageDeal(3, "Gamma pilot", "won", 45_000, { organization_name: "Zenith Bank" }),
  stageDeal(4, "Delta audit", "lost", 5_000, { lost_reason: "Went elsewhere" }),
  stageDeal(5, "Epsilon trial", "lost", 1_000, {
    organization_id: null,
    organization_name: null,
  }),
];

async function openPipeline() {
  const api = fakeApi({
    "/meta": META,
    "/organizations": ORGANIZATIONS,
    "/contacts": CONTACTS,
    "/pipeline": makePipeline(DEALS),
  });
  renderWithApp(<PipelinePage />, { route: "/pipeline" });
  await screen.findByRole("list", { name: "New deals" });
  return { api, user: userEvent.setup() };
}

const column = (label: string) =>
  screen.getByRole("group", { name: new RegExp(`^${label} column`) });

test("the header totals cover the open deals only (P5)", async () => {
  await openPipeline();

  expect(screen.getByText("2 open deals")).toBeInTheDocument();
  expect(screen.getByTestId("board-totals")).toHaveTextContent(
    "$30,000 USD open, $11,000 USD expected.",
  );
});

test("there are six columns, with Won and Lost marked all time (P1, P5)", async () => {
  await openPipeline();

  expect(screen.getAllByRole("list").map((list) => list.getAttribute("aria-label"))).toEqual([
    "New deals",
    "Qualified deals",
    "Proposal deals",
    "Negotiation deals",
    "Won deals",
    "Lost deals",
  ]);
  expect(column("Proposal")).toHaveTextContent("Proposal1$20,000$10,000 expected");
  expect(column("Qualified")).toHaveTextContent("Qualified0$0$0 expected");
  expect(column("Won")).toHaveTextContent("Won1$45,000all time");
  expect(column("Lost")).toHaveTextContent("Lost2$6,000all time");
});

test("an open card shows the deal's details, and its lateness (P2, D4)", async () => {
  await openPipeline();

  expect(card("Alpha rollout")).toHaveTextContent("Acme Corp");
  expect(card("Alpha rollout")).toHaveTextContent("$10,000");
  expect(card("Alpha rollout")).toHaveTextContent("10%");
  expect(card("Alpha rollout")).toHaveTextContent("Ben Cole");
  expect(card("Alpha rollout")).toHaveTextContent("15 Feb");
  expect(card("Alpha rollout")).not.toHaveTextContent("Late by");
  expect(card("Beta licence")).toHaveAccessibleName("Beta licence, no organization, $20,000, late");
  expect(card("Beta licence")).toHaveTextContent("Late by 3 days");
  expect(card("Beta licence")).toHaveTextContent("No organization");
});

test("Won and Lost cards are compact, with the lost reason if there is one (P2)", async () => {
  await openPipeline();

  expect(card("Gamma pilot")).toHaveTextContent("Gamma pilot$45kZenith Bank");
  expect(card("Gamma pilot")).not.toHaveTextContent("%");
  expect(card("Delta audit")).toHaveTextContent("“Went elsewhere”");
  expect(card("Epsilon trial")).toHaveTextContent("No organization");
});

test("search filters cards by name, organization or contact, not the totals (P10)", async () => {
  const { user } = await openPipeline();
  const search = screen.getByRole("searchbox", { name: "Search deals" });

  await user.type(search, "zenith");
  expect(cardNames("Won")).toEqual(["Gamma pilot"]);
  expect(cardNames("New")).toEqual([]);

  await user.clear(search);
  await user.type(search, "ben c");
  expect(cardNames("New")).toEqual(["Alpha rollout"]);
  expect(cardNames("Won")).toEqual([]);

  await user.clear(search);
  await user.type(search, "  DELTA ");
  expect(cardNames("Lost")).toEqual(["Delta audit"]);
  expect(screen.getByTestId("board-totals")).toHaveTextContent("$30,000 USD open");
  expect(column("Lost")).toHaveTextContent("Lost2$6,000");
});

test("clicking a card opens the deal (P2)", async () => {
  const { user } = await openPipeline();

  await user.click(card("Alpha rollout"));

  expect(currentLocation()).toBe("/deals/1");
});

test("pressing Enter on a card opens the deal (P2)", async () => {
  const { user } = await openPipeline();

  card("Beta licence").focus();
  await user.keyboard("{Enter}");

  expect(currentLocation()).toBe("/deals/2");
});

test("only open stages have an Add deal button in their column (P7)", async () => {
  await openPipeline();

  expect(
    screen
      .getAllByRole("button", { name: /^Add deal to/ })
      .map((button) => button.getAttribute("aria-label")),
  ).toEqual([
    "Add deal to New",
    "Add deal to Qualified",
    "Add deal to Proposal",
    "Add deal to Negotiation",
  ]);
});

test("adding from a column starts the form at that stage (P7)", async () => {
  const { user } = await openPipeline();

  await user.click(screen.getByRole("button", { name: "Add deal to Proposal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });

  expect(within(dialog).getByRole("combobox", { name: "Stage" })).toHaveValue("proposal");

  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the header's Add deal starts the form at New", async () => {
  const { user } = await openPipeline();

  await user.click(screen.getByRole("button", { name: "Add deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });

  expect(within(dialog).getByRole("combobox", { name: "Stage" })).toHaveValue("new");
});

test("a failed load shows the error", async () => {
  fakeApi({ "/meta": META });
  renderWithApp(<PipelinePage />, { route: "/pipeline" });

  expect(await screen.findByText("Not found")).toBeInTheDocument();
});
