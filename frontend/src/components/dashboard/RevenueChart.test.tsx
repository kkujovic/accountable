import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { makeDashboard } from "../../test/dashboardData";
import type { Month } from "../../lib/types";
import { RevenueChart } from "./RevenueChart";

// jsdom has no layout, and the chart only draws once it knows its size.
beforeEach(() => {
  // Blocks are the chart's size; anything else, such as a measured label, takes no room.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this instanceof HTMLDivElement ? new DOMRect(0, 0, 700, 300) : new DOMRect();
  });
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(700);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(700);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
});
afterEach(() => vi.restoreAllMocks());

const months = (dollars: number[]): Month[] =>
  makeDashboard().months.map((month, i) => ({ ...month, revenue_won_cents: dollars[i] * 100 }));

const chartText = () =>
  Array.from(
    screen.getByTestId("revenue-chart").querySelectorAll("svg text"),
    (t) => t.textContent,
  );

/** Moves the pointer to a place across the chart. */
function hover(clientX: number) {
  const surface = screen.getByTestId("revenue-chart").querySelector("svg")!;
  fireEvent.mouseMove(surface, { clientX, clientY: 150 });
}

test.each([
  [[0, 0, 0, 0, 0, 0], ["$0"]],
  [
    [20_000, 35_000, 0, 180_000, 40_000, 60_000],
    ["$0", "$50k", "$100k", "$150k", "$200k"],
  ],
  [
    [0, 0, 0, 3_000, 0, 0],
    ["$0", "$1k", "$2k", "$3k"],
  ],
])("revenue of %j is drawn on a clean scale", (dollars, ticks) => {
  render(<RevenueChart months={months(dollars)} />);

  const scale = chartText().filter((text) => text?.startsWith("$"));
  expect(scale).toEqual(expect.arrayContaining(ticks));
  expect(chartText()).toEqual(expect.arrayContaining(["Jul", "Dec"]));
});

test("hovering a month shows its name and revenue until the pointer leaves (H2)", async () => {
  render(<RevenueChart months={months([20_000, 35_000, 0, 90_000, 40_000, 60_000])} />);

  hover(400);

  await waitFor(() => expect(chartText()).toContain("October"));
  expect(chartText()).toContain("$90,000 USD");

  fireEvent.mouseLeave(screen.getByTestId("revenue-chart").querySelector("svg")!.parentElement!);
  await waitFor(() => expect(chartText()).not.toContain("October"));
});
