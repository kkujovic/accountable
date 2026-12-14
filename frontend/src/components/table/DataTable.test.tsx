import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataTable, type Column } from "./DataTable";

interface Row {
  id: number;
  name: string;
  city: string | null;
  value: number;
}

const ROWS: Row[] = [
  { id: 1, name: "Acme", city: "Boston", value: 900 },
  { id: 2, name: "Zeta", city: "Austin", value: 10_000 },
  { id: 3, name: "Brightline", city: null, value: 25 },
];

const COLUMNS: Column<Row>[] = [
  { id: "name", header: "Name", value: (r) => r.name, searchable: true },
  { id: "city", header: "City", value: (r) => r.city, searchable: true },
  { id: "value", header: "Value", value: (r) => r.value, numeric: true },
];

function setup() {
  const handlers = { onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(
    <DataTable
      rows={ROWS}
      columns={COLUMNS}
      rowId={(r) => r.id}
      noun="organizations"
      rowLabel={(r) => r.name}
      searchPlaceholder="Search organizations"
      {...handlers}
    />,
  );
  return { user: userEvent.setup(), ...handlers };
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);

test("search filters as you type across the searchable columns", async () => {
  const { user } = setup();
  const box = screen.getByRole("searchbox", { name: "Search organizations" });
  await user.type(box, "aus");
  expect(names()).toEqual(["Zeta"]);
  await user.clear(box);
  await user.type(box, "BRIGHT");
  expect(names()).toEqual(["Brightline"]);
  await user.clear(box);
  await user.type(box, "900"); // value isn't searchable
  expect(names()).toEqual([]);
});

test("clicking a heading sorts, clicking again reverses, with the arrow shown", async () => {
  const { user } = setup();
  await user.click(screen.getByRole("button", { name: "Name" }));
  expect(names()).toEqual(["Acme", "Brightline", "Zeta"]);
  expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  expect(screen.getByLabelText("sorted ascending")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /Name/ }));
  expect(names()).toEqual(["Zeta", "Brightline", "Acme"]);
  expect(screen.getByLabelText("sorted descending")).toBeInTheDocument();
});

test("numbers sort as numbers", async () => {
  const { user } = setup();
  await user.click(screen.getByRole("button", { name: "Value" }));
  expect(names()).toEqual(["Brightline", "Acme", "Zeta"]); // 25, 900, 10000
});

test("empty values sort last", async () => {
  const { user } = setup();
  await user.click(screen.getByRole("button", { name: "City" }));
  expect(names()).toEqual(["Zeta", "Acme", "Brightline"]);
});

test("row click opens the record, Edit and Delete don't", async () => {
  const { user, onOpen, onEdit, onDelete } = setup();
  await user.click(screen.getByText("Zeta"));
  expect(onOpen).toHaveBeenCalledWith(ROWS[1]);
  await user.click(screen.getByRole("button", { name: "Edit Acme" }));
  expect(onEdit).toHaveBeenCalledWith(ROWS[0]);
  await user.click(screen.getByRole("button", { name: "Delete Acme" }));
  expect(onDelete).toHaveBeenCalledWith(ROWS[0]);
  expect(onOpen).toHaveBeenCalledTimes(1);
});

test("the empty state names the search and its button clears it", async () => {
  const { user } = setup();
  await user.type(screen.getByRole("searchbox"), "xyz");
  expect(screen.getByText("No organizations match ‘xyz’")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(names()).toHaveLength(3);
  expect(screen.getByRole("searchbox")).toHaveValue("");
});

test("the search box's clear button empties it and brings the rows back", async () => {
  const { user } = setup();
  await user.type(screen.getByRole("searchbox"), "zeta");
  await user.click(screen.getByRole("button", { name: "Clear the search box" }));
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(names()).toHaveLength(3);
});
