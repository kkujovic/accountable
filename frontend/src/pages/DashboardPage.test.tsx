import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Dashboard } from "../lib/types";
import { makeDashboard, makeEntry } from "../test/dashboardData";
import { CONTACTS, META, ORGANIZATIONS } from "../test/fixtures";
import { fakeApi, renderWithApp, type Call } from "../test/render";
import { DashboardPage } from "./DashboardPage";

type Reply = { status: number; body?: unknown };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 14, 11));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function openDashboard({
  data = makeDashboard(),
  handle,
  route = "/",
}: {
  data?: Dashboard;
  handle?: (call: Call) => Reply | Promise<Reply> | undefined;
  route?: string;
} = {}) {
  const gets = {
    "/meta": META,
    "/organizations": ORGANIZATIONS,
    "/contacts": CONTACTS,
    "/dashboard": data,
  };
  const api = fakeApi(gets, handle);
  renderWithApp(<DashboardPage />, { route });
  await screen.findByRole("region", { name: "Headline figures" });
  return { api, gets, user: userEvent.setup() };
}

const panel = (name: string) => screen.getByRole("region", { name });

test("the header gives today's date and what has been won this month", async () => {
  await openDashboard();

  expect(screen.getByText("Monday, 14 December")).toBeInTheDocument();
  expect(screen.getByTestId("dashboard-summary")).toHaveTextContent(
    "December so far: $60,000 USD won from 2 deals.",
  );
});

test("the header says so when nothing has been won this month", async () => {
  const data = makeDashboard();
  data.headline.deals_won_this_month = 0;

  await openDashboard({ data });

  expect(screen.getByText("December so far: nothing won yet.")).toBeInTheDocument();
});

test("the four headline figures show their values and footnotes (H1)", async () => {
  await openDashboard();
  const headline = panel("Headline figures");

  expect(within(headline).getByText("$60,000")).toBeInTheDocument();
  expect(within(headline).getByText("+50%")).toBeInTheDocument();
  expect(within(headline).getByText(/vs November/)).toBeInTheDocument();
  expect(within(headline).getByText("$100,000")).toBeInTheDocument();
  expect(within(headline).getByText("4 deals · 1 late")).toBeInTheDocument();
  expect(within(headline).getByText("$42,250")).toBeInTheDocument();
  expect(within(headline).getByText("60%")).toBeInTheDocument();
  expect(within(headline).getByText("6 won")).toBeInTheDocument();
  expect(within(headline).getByText(/4 lost/)).toBeInTheDocument();
});

test("the trend lines and stage bars are described for screen readers", async () => {
  await openDashboard();
  const headline = within(panel("Headline figures"));

  expect(
    headline.getByRole("img", { name: /^Revenue won by month: Jul \$20,000, .*Dec \$60,000$/ }),
  ).toBeInTheDocument();
  expect(
    headline.getByRole("img", { name: /^Win rate by month: Jul 50%, Aug 100%, Sep —/ }),
  ).toBeInTheDocument();
  expect(
    headline.getByRole("img", { name: /^Open pipeline by stage: New \$10,000, Qualified/ }),
  ).toBeInTheDocument();
  expect(
    headline.getByRole("img", { name: /^Expected revenue by stage: New \$1,000, / }),
  ).toBeInTheDocument();
});

test.each([
  [-25, "−25%"],
  [0, "0%"],
])("a change of %i%% on last month reads %s", async (change, text) => {
  const data = makeDashboard();
  data.headline.change_vs_last_month_pct = change;

  await openDashboard({ data });

  expect(within(panel("Headline figures")).getByText(text)).toBeInTheDocument();
});

test("figures with nothing to compare against say why", async () => {
  const data = makeDashboard({ months: [] });
  Object.assign(data.headline, {
    change_vs_last_month_pct: null,
    win_rate_pct: null,
    won_count: 0,
    lost_count: 0,
  });

  await openDashboard({ data });
  const headline = panel("Headline figures");

  expect(within(headline).getByText("Nothing won in last month")).toBeInTheDocument();
  expect(within(headline).getByText("No deals closed in 6 months")).toBeInTheDocument();
  expect(within(headline).getByText("—")).toBeInTheDocument();
});

test("revenue per month is given in a table for screen readers (H2)", async () => {
  await openDashboard();

  const table = screen.getByRole("table", { name: "Revenue won by month" });
  expect(within(table).getByRole("row", { name: "October $90,000 USD" })).toBeInTheDocument();
  expect(within(table).getAllByRole("row")).toHaveLength(7);
});

test("deals won per month come with counts and revenue (H3)", async () => {
  await openDashboard();
  const chart = panel("Deals won by month");

  expect(
    within(chart).getByRole("listitem", { name: "October: 4 deals won, $90k" }),
  ).toBeInTheDocument();
  expect(
    within(chart).getByRole("listitem", { name: "September: 0 deals won, $0" }),
  ).toBeInTheDocument();
  expect(
    within(chart).getByRole("listitem", { name: "December: 2 deals won, $60k, month to date" }),
  ).toBeInTheDocument();
  expect(
    within(chart).getByText(
      "10 deals won in 6 months, 1.7 a month on average. December is month to date.",
    ),
  ).toBeInTheDocument();
});

test("the funnel shows the value at each step and the share kept (H5)", async () => {
  await openDashboard();
  const funnel = panel("Sales funnel");

  const steps = within(funnel).getAllByRole("listitem");
  expect(steps.map((s) => s.textContent)).toEqual([
    "New$500,000",
    "Qualified$400,000",
    "Proposal$300,000",
    "Negotiation$200,000",
    "Won$100,000",
  ]);
  expect(within(funnel).getByText("← 80% kept from New")).toBeInTheDocument();
  expect(within(funnel).getByText("← 50% kept from Negotiation")).toBeInTheDocument();
  expect(within(funnel).getByText(/20% of it was won/)).toBeInTheDocument();
});

test("an empty funnel step has nothing to keep and no won share", async () => {
  const data = makeDashboard({ funnel_won_pct: null });
  data.funnel[1].kept_pct = null;

  await openDashboard({ data });
  const funnel = panel("Sales funnel");

  expect(within(funnel).getByText("nothing to keep")).toBeInTheDocument();
  expect(within(funnel).queryByText(/of it was won/)).not.toBeInTheDocument();
});

test("the pipeline ring gives each stage's value and expected revenue (H4)", async () => {
  await openDashboard();
  const ring = panel("Open pipeline");

  expect(
    within(ring).getByRole("img", { name: /Negotiation \$40,000\. Expected revenue \$51,000\.$/ }),
  ).toBeInTheDocument();
  const legend = within(ring).getAllByRole("listitem");
  expect(legend).toHaveLength(4);
  expect(legend[1]).toHaveTextContent("Qualified$20k$5k expected");
});

test("recent activity links each entry to its record and says how long ago (H6)", async () => {
  await openDashboard();
  const recent = panel("Recent activity");
  const [call, email, move] = within(recent).getAllByRole("listitem");

  expect(call).toHaveTextContent("Talked through pricingStore rollout · 2 hours ago");
  expect(within(call).getByRole("link", { name: "Store rollout" })).toHaveAttribute(
    "href",
    "/deals/7",
  );
  expect(email).toHaveTextContent("Sent the brochureBen Cole · 2 days ago");
  expect(within(email).getByRole("link", { name: "Ben Cole" })).toHaveAttribute(
    "href",
    "/contacts/2",
  );
  expect(move).toHaveTextContent("Moved from Proposal to Negotiation");
  expect(move).toHaveTextContent("Bank renewal · Zenith Bank · 3 days ago");
});

test("an entry with no record or type is still listed", async () => {
  const data = makeDashboard({
    recent_activity: [makeEntry({ type: null, description: "A loose note" })],
  });

  await openDashboard({ data });
  const recent = panel("Recent activity");

  expect(within(recent).getByText("A loose note")).toBeInTheDocument();
  expect(within(recent).queryByRole("link")).not.toBeInTheDocument();
});

test("empty follow-ups and activity say so", async () => {
  await openDashboard({ data: makeDashboard({ follow_ups: [], recent_activity: [] }) });

  expect(screen.getByText("Nothing due in the next 7 days.")).toBeInTheDocument();
  expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
  expect(within(panel("Follow-ups")).getByText("0 due")).toBeInTheDocument();
});

test("follow-ups say how overdue or soon they are and link their record (H7)", async () => {
  await openDashboard();
  const followUps = panel("Follow-ups");
  const [overdue, today, later] = within(followUps).getAllByRole("listitem");

  expect(within(followUps).getByText("1 overdue")).toBeInTheDocument();
  expect(overdue).toHaveTextContent("Overdue · 5 days");
  expect(within(overdue).getByRole("link", { name: "Store rollout" })).toHaveAttribute(
    "href",
    "/deals/7",
  );
  expect(today).toHaveTextContent("Today");
  expect(within(today).getByRole("link", { name: "Ben Cole" })).toHaveAttribute(
    "href",
    "/contacts/2",
  );
  expect(later).toHaveTextContent("In 4 days");
  expect(within(later).queryByRole("link")).not.toBeInTheDocument();
});

test("with nothing overdue the follow-up panel counts what is due", async () => {
  const data = makeDashboard();
  data.follow_ups = data.follow_ups.slice(1);

  await openDashboard({ data });

  expect(within(panel("Follow-ups")).getByText("2 due")).toBeInTheDocument();
});

test("Done removes a follow-up at once and saves it (H7)", async () => {
  let release!: (reply: Reply) => void;
  const held = new Promise<Reply>((resolve) => (release = resolve));
  const { api, user } = await openDashboard({ handle: () => held });

  await user.click(screen.getByRole("button", { name: "Mark done: Chase the signature" }));

  // The server hasn't answered yet.
  expect(screen.queryByText("Chase the signature")).not.toBeInTheDocument();
  expect(api.writes()).toEqual([
    { method: "PATCH", path: "/activities/11", body: { follow_up_done: true } },
  ]);
  await act(async () => release({ status: 200, body: {} }));
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
});

test("a follow-up comes back if saving it fails (H7)", async () => {
  const { user } = await openDashboard({
    handle: () => ({ status: 500, body: { detail: "Database is locked" } }),
  });

  await user.click(screen.getByRole("button", { name: "Mark done: Send the quote" }));

  expect(await screen.findByText("Not saved. Database is locked")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Mark done: Send the quote" })).toBeInTheDocument();
});

test("figures are fetched again after a change (H8)", async () => {
  const { gets, user } = await openDashboard();
  const changed = makeDashboard();
  changed.headline.open_value_cents = 12_345_600;
  gets["/dashboard"] = changed;

  await user.click(screen.getByRole("button", { name: "Mark done: Book a demo" }));

  expect(await screen.findByText("$123,456")).toBeInTheDocument();
});

test("Add deal opens the deal form", async () => {
  const { user } = await openDashboard();

  await user.click(screen.getByRole("button", { name: "Add deal" }));

  expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
});

test("a link to the follow-ups scrolls to them once they've loaded", async () => {
  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});

  await openDashboard({ route: "/#follow-ups" });

  await waitFor(() => expect(scrolled).toHaveBeenCalled());
  expect(scrolled.mock.contexts[0]).toBe(panel("Follow-ups"));
});

test("the page says it is loading until the figures arrive", async () => {
  fakeApi({ "/meta": META, "/dashboard": makeDashboard() });
  renderWithApp(<DashboardPage />);

  expect(screen.getByText("Loading…")).toBeInTheDocument();
  expect(await screen.findByRole("region", { name: "Headline figures" })).toBeInTheDocument();
});

test("a failed load shows the error", async () => {
  fakeApi({});
  renderWithApp(<DashboardPage />);

  expect(await screen.findByText("Not found")).toBeInTheDocument();
});

test("each activity in recent activity shows who logged it (U8)", async () => {
  await openDashboard();
  const [call, email, move] = within(panel("Recent activity")).getAllByRole("listitem");

  expect(within(call!).getByRole("img", { name: "Rowan Achebe" })).toHaveTextContent("RA");
  expect(within(email!).getByRole("img", { name: "Rowan Achebe" })).toBeInTheDocument();
  expect(within(move!).queryByRole("img")).not.toBeInTheDocument();
});
