import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { makeDashboard, makePipeline, SUMMARY } from "./test/dashboardData";
import { CONTACTS, COUNTS, GETS, META } from "./test/fixtures";
import { fakeApi } from "./test/render";

const ANSWERS = {
  ...GETS,
  "/contacts": CONTACTS,
  "/contacts/status-counts": COUNTS,
  "/summary": SUMMARY,
  "/dashboard": makeDashboard(),
  "/pipeline": makePipeline([]),
};

function openAt(path: string, answers: Record<string, unknown> = ANSWERS) {
  window.history.pushState({}, "", path);
  const api = fakeApi(answers);
  render(<App />);
  return { api, user: userEvent.setup() };
}

const title = (name: string) => screen.findByRole("heading", { level: 1, name });
const sections = () => screen.getByRole("navigation", { name: "Sections" });
const today = () => screen.getByRole("region", { name: "Today" });

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("the app opens on the dashboard with the five sections in the sidebar (G1)", async () => {
  openAt("/");

  expect(await title("Dashboard")).toBeInTheDocument();
  expect(screen.getByText("Sales, kept in order")).toBeInTheDocument();
  expect(
    within(sections())
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/", "/organizations", "/contacts", "/deals", "/pipeline"]);
  expect(within(sections()).getByRole("link", { name: "Dashboard" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("the sidebar counts records, and open deals for the pipeline", async () => {
  openAt("/");
  await title("Dashboard");

  expect(await within(sections()).findByLabelText("15 organizations")).toHaveTextContent("15");
  expect(within(sections()).getByLabelText("48 contacts")).toBeInTheDocument();
  expect(within(sections()).getByLabelText("45 deals")).toBeInTheDocument();
  expect(within(sections()).getByLabelText("27 pipeline")).toBeInTheDocument();
});

test("the Today card counts what needs attention and links to it", async () => {
  openAt("/");
  await title("Dashboard");

  const overdue = await within(today()).findByRole("link", { name: /^Follow-ups overdue\s*5$/ });
  expect(overdue).toHaveAttribute("href", "/#follow-ups");
  expect(within(today()).getByRole("link", { name: /^Due today\s*2$/ })).toHaveAttribute(
    "href",
    "/#follow-ups",
  );
  expect(within(today()).getByRole("link", { name: /^Late deals\s*3$/ })).toHaveAttribute(
    "href",
    "/pipeline",
  );
});

test("every page has the top bar with the search and the user menu (G1, F1, U9)", async () => {
  const { user } = openAt("/");
  await title("Dashboard");

  for (const name of ["Deals", "Pipeline"]) {
    await user.click(within(sections()).getByRole("link", { name: new RegExp(`^${name}`) }));
    expect(await title(name)).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Search organizations, contacts and deals" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", {
        name: "Account and settings for Riley Tester",
      }),
    ).toHaveTextContent("RT");
  }
  expect(screen.queryByRole("switch", { name: "Dark mode" })).not.toBeInTheDocument();
});

test("counts are left blank while the summary isn't there", async () => {
  const withoutSummary: Record<string, unknown> = { ...ANSWERS };
  delete withoutSummary["/summary"];
  openAt("/", withoutSummary);

  await title("Dashboard");
  expect(within(today()).getByRole("link", { name: "Late deals" })).toBeInTheDocument();
  expect(within(sections()).getByRole("link", { name: "Organizations" })).toBeInTheDocument();
});

test.each([
  ["Organizations", "/organizations"],
  ["Contacts", "/contacts"],
  ["Deals", "/deals"],
  ["Pipeline", "/pipeline"],
])("the sidebar leads to %s, starting at the top of the page", async (name, path) => {
  const { user } = openAt("/");
  await title("Dashboard");
  vi.mocked(window.scrollTo).mockClear();

  await user.click(within(sections()).getByRole("link", { name: new RegExp(`^${name}`) }));

  expect(await title(name)).toBeInTheDocument();
  expect(window.location.pathname).toBe(path);
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
});

test("a link to a spot on the page doesn't jump to the top", async () => {
  const { user } = openAt("/pipeline");
  await title("Pipeline");
  vi.mocked(window.scrollTo).mockClear();

  await user.click(await within(today()).findByRole("link", { name: /^Due today/ }));

  expect(await title("Dashboard")).toBeInTheDocument();
  expect(window.location.hash).toBe("#follow-ups");
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("an address that matches nothing leads back to the dashboard (G1)", async () => {
  const { user } = openAt("/nowhere");

  expect(await title("Not found")).toBeInTheDocument();
  expect(
    screen.getByText("This page doesn't exist. It may have been deleted."),
  ).toBeInTheDocument();

  await user.click(screen.getByRole("link", { name: "Back to the dashboard" }));

  expect(await title("Dashboard")).toBeInTheDocument();
});

test.each([
  ["/organizations/404", "organization"],
  ["/contacts/404", "contact"],
  ["/deals/404", "deal"],
  ["/deals/abc", "deal"],
])("%s shows that the record doesn't exist, without asking twice (G1)", async (path, what) => {
  const { api } = openAt(path);

  expect(
    await screen.findByText(`This ${what} doesn't exist. It may have been deleted.`),
  ).toBeInTheDocument();
  const recordCalls = api.calls.filter((call) => call.path === path);
  expect(recordCalls.length).toBeLessThanOrEqual(1);
});

test("a dropped connection is tried again", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.pushState({}, "", "/");
  let dropped = false;
  fakeApi(ANSWERS);
  const answer = globalThis.fetch;
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
    if (path === "/api/dashboard" && !dropped) {
      dropped = true;
      return Promise.reject(new TypeError("Failed to fetch"));
    }
    return answer(path, init);
  });
  render(<App />);

  await waitFor(() => expect(dropped).toBe(true));
  await act(() => vi.advanceTimersByTimeAsync(5_000));

  expect(await screen.findByRole("region", { name: "Headline figures" })).toBeInTheDocument();
});

test("the pipeline is reachable directly and reads the stages once", async () => {
  const { api } = openAt("/pipeline", { ...ANSWERS, "/meta": META });

  expect(await screen.findByRole("list", { name: "New deals" })).toBeInTheDocument();
  expect(api.calls.filter((call) => call.path === "/meta")).toHaveLength(1);
});
