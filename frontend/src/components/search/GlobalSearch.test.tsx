import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SearchResults } from "../../lib/types";
import { META } from "../../test/fixtures";
import { currentLocation, fakeApi, renderWithApp } from "../../test/render";
import { GlobalSearch } from "./GlobalSearch";

const NOTHING: SearchResults = { organizations: [], contacts: [], deals: [] };

const HARBOR: SearchResults = {
  organizations: [{ id: 4, name: "Harbor Analytics", industry: "Data" }],
  contacts: [],
  deals: [
    {
      id: 9,
      name: "Harbor data platform",
      organization_name: "Harbor Analytics",
      stage: "proposal",
    },
    { id: 10, name: "Harbor renewal", organization_name: null, stage: "won" },
  ],
};

const INES: SearchResults = {
  organizations: [],
  contacts: [{ id: 3, name: "Ines Duarte", organization_name: "Tidewater Ports" }],
  deals: [],
};

type Answers = Record<string, SearchResults | Promise<SearchResults>>;

/** Answers each search from `answers` by its text; the other GETs from the usual fixtures. */
function setup(answers: Answers = {}) {
  const api = fakeApi({ "/meta": META });
  const otherwise = globalThis.fetch;
  const searches: string[] = [];
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://localhost");
    if (url.pathname !== "/api/search") return otherwise(input, init);
    const q = url.searchParams.get("q") ?? "";
    searches.push(q);
    const body = await (answers[q] ?? NOTHING);
    return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
  });
  renderWithApp(
    <>
      <GlobalSearch />
      <button type="button">Elsewhere</button>
    </>,
    { route: "/deals" },
  );
  return { user: userEvent.setup(), searches, api };
}

const box = () =>
  screen.getByRole("combobox", { name: "Search organizations, contacts and deals" });
const list = () => screen.queryByRole("listbox");
const options = () => screen.getAllByRole("option");
const selected = () => screen.getByRole("option", { selected: true });

async function typeAndWait(user: ReturnType<typeof userEvent.setup>, text: string, first: string) {
  await user.type(box(), text);
  await screen.findByRole("option", { name: new RegExp(`^${first}`) });
}

test("an empty or blank box shows no list and asks nothing (F2)", async () => {
  const { user, searches } = setup();

  await user.click(box());
  await user.type(box(), "   ");
  await new Promise((resolve) => setTimeout(resolve, 200));

  expect(list()).not.toBeInTheDocument();
  expect(searches).toEqual([]);
  expect(box()).toHaveAttribute("aria-expanded", "false");
});

test("results come in groups with their headings, empty groups left out (F3, F4)", async () => {
  const { user, searches } = setup({ harbor: HARBOR });

  await typeAndWait(user, "  harbor", "Harbor Analytics");

  expect(searches).toEqual(["harbor"]);
  const groups = within(list()!).getAllByRole("group");
  expect(groups).toHaveLength(2);
  expect(screen.getByText("Organizations")).toBeInTheDocument();
  expect(screen.getByText("Deals")).toBeInTheDocument();
  expect(screen.queryByText("Contacts")).not.toBeInTheDocument();
  expect(options().map((o) => o.textContent)).toEqual([
    "Harbor AnalyticsData",
    "Harbor data platformHarbor Analytics · Proposal",
    "Harbor renewalWon",
  ]);
  const matched = within(options()[1]!).getByText("Harbor", { selector: ".font-semibold" });
  expect(matched).toBeInTheDocument();
});

test("a search with no match says so (F3)", async () => {
  const { user } = setup();

  await user.type(box(), "zzz");

  expect(await screen.findByText("No matches for “zzz”")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent('No matches for "zzz"');
});

test("the first result is highlighted, the arrows move across groups and Enter opens one (F5)", async () => {
  const { user } = setup({ harbor: HARBOR });
  await typeAndWait(user, "harbor", "Harbor Analytics");

  expect(selected()).toHaveTextContent("Harbor Analytics");
  await user.keyboard("{ArrowDown}");
  expect(selected()).toHaveTextContent("Harbor data platform");
  expect(box()).toHaveAttribute("aria-activedescendant", selected().id);

  await user.keyboard("{Enter}");

  expect(currentLocation()).toBe("/deals/9");
  expect(box()).toHaveValue("");
  expect(list()).not.toBeInTheDocument();
});

test("typing then Enter opens the first result (F5)", async () => {
  const { user } = setup({ ines: INES });
  await typeAndWait(user, "ines", "Ines Duarte");

  await user.keyboard("{Enter}");

  expect(currentLocation()).toBe("/contacts/3");
});

test("a click opens a result (F5)", async () => {
  const { user } = setup({ harbor: HARBOR });
  await typeAndWait(user, "harbor", "Harbor Analytics");

  await user.click(screen.getByRole("option", { name: /^Harbor Analytics/ }));

  expect(currentLocation()).toBe("/organizations/4");
  expect(box()).toHaveValue("");
});

test("one Escape closes the list, a second clears the box (F5)", async () => {
  const { user } = setup({ ines: INES });
  await typeAndWait(user, "ines", "Ines Duarte");

  await user.keyboard("{Escape}");
  expect(list()).not.toBeInTheDocument();
  expect(box()).toHaveValue("ines");

  await user.keyboard("{ArrowDown}");
  expect(list()).toBeInTheDocument();
  await user.keyboard("{Escape}{Escape}");
  expect(box()).toHaveValue("");
});

test("a click elsewhere closes the list, and coming back opens it (F5)", async () => {
  const { user } = setup({ ines: INES });
  await typeAndWait(user, "ines", "Ines Duarte");

  await user.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(list()).not.toBeInTheDocument();

  await user.click(box());
  expect(list()).toBeInTheDocument();
});

test("the box says whether the list is open and the count is announced (F6)", async () => {
  const { user } = setup({ harbor: HARBOR });
  expect(box()).toHaveAttribute("aria-expanded", "false");

  await typeAndWait(user, "harbor", "Harbor Analytics");

  expect(box()).toHaveAttribute("aria-expanded", "true");
  expect(box()).toHaveAttribute("aria-controls", list()!.id);
  expect(screen.getByRole("status")).toHaveTextContent("3 results");
});

test("old results stay while new ones load, and a late reply to an older search is ignored (F7)", async () => {
  let answerHarbor!: (results: SearchResults) => void;
  const harbor = new Promise<SearchResults>((resolve) => (answerHarbor = resolve));
  const { user, searches } = setup({ ines: INES, harbor });
  await typeAndWait(user, "ines", "Ines Duarte");

  await user.clear(box());
  await user.type(box(), "harbor");
  await waitFor(() => expect(searches).toContain("harbor"));
  // The new search is out, so the old results stay.
  expect(screen.getByRole("option", { name: /Ines Duarte/ })).toBeInTheDocument();

  await user.clear(box());
  await typeAndWait(user, "ines", "Ines Duarte");
  await act(async () => answerHarbor(HARBOR));

  expect(options().map((o) => o.textContent)).toEqual(["Ines DuarteTidewater Ports"]);
});
