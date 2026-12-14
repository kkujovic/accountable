import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { ORGANIZATIONS } from "../test/fixtures";
import { firstCells, renderPage } from "../test/recordPage";
import { currentLocation, fakeApi, type Call } from "../test/render";
import { OrganizationsPage } from "./OrganizationsPage";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

const LIST = [
  { ...ORGANIZATIONS[1], website: "zenith.example", open_value_cents: 1_500_000 },
  { ...ORGANIZATIONS[0], contact_count: 2, open_deal_count: 1, open_value_cents: 4_000_000 },
];

function setup({
  organizations = LIST,
  handle,
}: {
  organizations?: typeof LIST;
  handle?: (call: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi(
    {
      "/organizations": organizations,
      "/organizations/1/delete-impact": { contacts: 4, deals: 3 },
    },
    handle,
  );
  renderPage("/organizations", "/organizations", <OrganizationsPage />);
  return { user: userEvent.setup(), api };
}

const loaded = () => screen.findByRole("row", { name: /Acme Corp/ });

test("lists organizations by name, with the open value across all of them (O2)", async () => {
  setup();
  await loaded();
  expect(firstCells()).toEqual(["Acme Corp", "Zenith Bank"]);
  expect(screen.getByRole("row", { name: /Acme Corp/ })).toHaveTextContent("$40,000");
  expect(screen.getByRole("row", { name: /Zenith Bank/ })).toHaveTextContent("zenith.example");
  expect(screen.getByText("$55,000 USD")).toBeInTheDocument();
  expect(screen.getByText("2 organizations")).toBeInTheDocument();
});

test("pressing Enter on a row opens the organization (G3)", async () => {
  const { user } = setup();
  (await loaded()).focus();
  await user.keyboard("{Enter}");
  expect(currentLocation()).toBe("/organizations/1");
});

test("Add organization opens an empty form with the name focused, and saving adds it", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Add organization" }));
  const dialog = await screen.findByRole("dialog", { name: "Add organization" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(name).toHaveFocus());

  await user.type(name, "Northwind");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Organization added")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({
    method: "POST",
    path: "/organizations",
    body: { name: "Northwind" },
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Edit on a row opens the form filled in, and saving changes that organization", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Edit Zenith Bank" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(name).toHaveFocus());
  expect(name).toHaveValue("Zenith Bank");
  expect(within(dialog).getByRole("textbox", { name: "Website" })).toHaveValue("zenith.example");

  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Organization saved")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({ method: "PATCH", path: "/organizations/2" });
  expect(currentLocation()).toBe("/organizations");
});

test("Delete says what happens to linked records, then deletes (G4, O4)", async () => {
  const { user, api } = setup({ handle: () => ({ status: 204 }) });
  await loaded();
  await user.click(screen.getByRole("button", { name: "Delete Acme Corp" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Acme Corp?" });
  expect(
    await within(dialog).findByText(
      "Acme Corp has 4 contacts and 3 deals. They will be kept, with no organization.",
    ),
  ).toBeInTheDocument();
  expect(api.writes()).toHaveLength(0);

  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
  expect(api.writes()).toEqual([{ method: "DELETE", path: "/organizations/1", body: undefined }]);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Cancel on the delete confirmation deletes nothing", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Delete Acme Corp" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Acme Corp?" });
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(api.writes()).toHaveLength(0);
});

test("a failed delete says so and keeps the confirmation open", async () => {
  const { user } = setup({ handle: () => ({ status: 500 }) });
  await loaded();
  await user.click(screen.getByRole("button", { name: "Delete Acme Corp" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Acme Corp?" });
  await within(dialog).findByText(/They will be kept/);
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(
    await screen.findByText("Not deleted. Something went wrong on the server"),
  ).toBeInTheDocument();
  expect(dialog).toBeInTheDocument();
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeEnabled();
});

test("with no organizations it asks for the first one", async () => {
  setup({ organizations: [] });
  expect(await screen.findByText("No organizations yet. Add the first one.")).toBeInTheDocument();
});

test("a list that fails to load shows the server's message", async () => {
  fakeApi({});
  renderPage("/organizations", "/organizations", <OrganizationsPage />);
  expect(await screen.findByText("Not found")).toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});
