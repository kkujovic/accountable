import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { keys } from "../api/keys";
import { CONTACTS, COUNTS, GETS, META, ORGANIZATIONS } from "../test/fixtures";
import { currentLocation, fakeApi, renderWithApp } from "../test/render";
import { ContactsPage } from "./ContactsPage";

function setup(route: string) {
  fakeApi(GETS);
  renderWithApp(<ContactsPage />, {
    route,
    seed: [[keys.meta, META], [keys.contacts, CONTACTS], [keys.contactCounts, COUNTS], [keys.organizations, ORGANIZATIONS]],
  });
  return userEvent.setup();
}

const names = () => screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);
const filter = (name: RegExp) => within(screen.getByRole("radiogroup", { name: "Status" })).getByRole("radio", { name });

test("the status filter shows each status with its count (C3)", () => {
  setup("/contacts");
  expect(filter(/^All/)).toHaveTextContent("All5");
  expect(filter(/^Leads/)).toHaveTextContent("Leads2");
  expect(filter(/^Qualified/)).toHaveTextContent("Qualified1");
  expect(filter(/^Customers/)).toHaveTextContent("Customers2");
  expect(filter(/^All/)).toHaveAttribute("aria-checked", "true");
  expect(names()).toHaveLength(5);
});

test("choosing a status filters the table and writes it to the URL (C3)", async () => {
  const user = setup("/contacts");
  await user.click(filter(/^Customers/));
  expect(names()).toEqual(["Anna Berg", "Dan Evans"]);
  expect(currentLocation()).toBe("/contacts?status=customer");

  await user.click(filter(/^Qualified/));
  expect(names()).toEqual(["Cara Diaz"]);
  expect(currentLocation()).toBe("/contacts?status=qualified");

  await user.click(filter(/^All/));
  expect(names()).toHaveLength(5);
  expect(currentLocation()).toBe("/contacts");
});

test("loading /contacts?status=lead selects Leads (C3)", () => {
  setup("/contacts?status=lead");
  expect(filter(/^Leads/)).toHaveAttribute("aria-checked", "true");
  expect(names()).toEqual(["Ben Cole", "Eve Fox"]);
});

test("the search works within the chosen status", async () => {
  const user = setup("/contacts?status=lead");
  await user.type(screen.getByRole("searchbox", { name: "Search contacts" }), "zenith");
  expect(names()).toEqual(["Eve Fox"]);
  await user.clear(screen.getByRole("searchbox", { name: "Search contacts" }));
  await user.type(screen.getByRole("searchbox", { name: "Search contacts" }), "anna");
  expect(screen.getByText(/No leads match/)).toBeInTheDocument();
});
