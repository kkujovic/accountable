import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { keys } from "../api/keys";
import { CONTACTS, COUNTS, GETS, META, ORGANIZATIONS } from "../test/fixtures";
import { firstCells as names } from "../test/recordPage";
import { currentLocation, fakeApi, renderWithApp, type Call } from "../test/render";
import { ContactsPage } from "./ContactsPage";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

function setup(
  route: string,
  {
    contacts = CONTACTS,
    handle,
  }: {
    contacts?: typeof CONTACTS;
    handle?: (call: Call) => { status: number; body?: unknown } | undefined;
  } = {},
) {
  fakeApi(
    { ...GETS, "/contacts": contacts, "/contacts/2/delete-impact": { activities: 0, deals: 0 } },
    handle,
  );
  renderWithApp(<ContactsPage />, {
    route,
    seed: [
      [keys.meta, META],
      [keys.contacts, contacts],
      [keys.contactCounts, COUNTS],
      [keys.organizations, ORGANIZATIONS],
    ],
  });
  return userEvent.setup();
}

const filter = (name: RegExp) =>
  within(screen.getByRole("radiogroup", { name: "Status" })).getByRole("radio", { name });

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

test("an unknown status in the URL shows everyone", () => {
  setup("/contacts?status=nonsense");
  expect(filter(/^All/)).toHaveAttribute("aria-checked", "true");
  expect(names()).toHaveLength(5);
});

test("a status with no contacts says so", async () => {
  const user = setup("/contacts", { contacts: CONTACTS.filter((c) => c.status !== "lead") });
  await user.click(filter(/^Leads/));
  expect(screen.getByText("No leads right now.")).toBeInTheDocument();
});

test("with no contacts at all it asks for the first one", () => {
  setup("/contacts", { contacts: [] });
  expect(screen.getByText("No contacts yet. Add the first one.")).toBeInTheDocument();
});

test.each([
  ["/contacts", "lead"],
  ["/contacts?status=qualified", "qualified"],
  ["/contacts?status=customer", "customer"],
])("on %s, Add contact starts with status %s (C3)", async (route, status) => {
  const user = setup(route);
  await user.click(screen.getByRole("button", { name: "Add contact" }));
  const dialog = await screen.findByRole("dialog", { name: "Add contact" });
  await waitFor(() =>
    expect(within(dialog).getByRole("textbox", { name: "First name" })).toHaveFocus(),
  );
  expect(within(dialog).getByRole("combobox", { name: "Status" })).toHaveValue(status);
});

test("Edit on a row opens the form for that contact", async () => {
  const user = setup("/contacts");
  await user.click(screen.getByRole("button", { name: "Edit Anna Berg" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
  const firstName = within(dialog).getByRole("textbox", { name: "First name" });
  await waitFor(() => expect(firstName).toHaveFocus());
  expect(firstName).toHaveValue("Anna");
  expect(within(dialog).getByRole("combobox", { name: "Status" })).toHaveValue("customer");
  expect(currentLocation()).toBe("/contacts");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("pressing Enter on a row opens the contact (G3)", async () => {
  const user = setup("/contacts");
  screen.getByRole("row", { name: /Ben Cole/ }).focus();
  await user.keyboard("{Enter}");
  expect(currentLocation()).toBe("/contacts/2");
});

test("Delete asks first, then deletes (G4)", async () => {
  const user = setup("/contacts", { handle: () => ({ status: 204 }) });
  await user.click(screen.getByRole("button", { name: "Delete Ben Cole" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Ben Cole?" });
  await within(dialog).findByText("Ben Cole has no activities or deals. Nothing else changes.");
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});
