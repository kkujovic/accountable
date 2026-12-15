import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { CONTACTS, GETS } from "../test/fixtures";
import { buildDeal, buildOrganizationDetail } from "../test/recordFixtures";
import { fact, renderPage } from "../test/recordPage";
import { currentLocation, fakeApi, type Call } from "../test/render";
import { OrganizationPage } from "./OrganizationPage";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

const ACME = buildOrganizationDetail({
  website: "acme.example",
  notes: "Renews every spring.",
  contact_count: 2,
  open_deal_count: 1,
  open_value_cents: 4_000_000,
  contacts: [{ ...CONTACTS[1], job_title: "Buyer" }, CONTACTS[3]],
  deals: [buildDeal()],
});

function setup({
  organization = ACME,
  route = "/organizations/1",
  handle,
}: {
  organization?: typeof ACME;
  route?: string;
  handle?: (call: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi(
    {
      ...GETS,
      "/organizations/1": organization,
      "/organizations/1/delete-impact": { contacts: 2, deals: 1 },
    },
    handle,
  );
  renderPage("/organizations/:id", route, <OrganizationPage />);
  return { user: userEvent.setup(), api };
}

const loaded = () => screen.findByRole("heading", { level: 1, name: "Acme Corp" });
const panel = (name: string) => within(screen.getByRole("region", { name }));

test("shows the details, contacts and deals, each linked (O3)", async () => {
  setup();
  await loaded();
  expect(fact("Industry")).toHaveTextContent("Retail");
  expect(fact("Open value")).toHaveTextContent("$40,000");
  expect(screen.getByText("Renews every spring.")).toBeInTheDocument();

  const contacts = panel("Contacts");
  expect(contacts.getByRole("link", { name: "Ben Cole" })).toHaveAttribute("href", "/contacts/2");
  expect(contacts.getByRole("row", { name: /Ben Cole/ })).toHaveTextContent("Buyer");
  const deals = panel("Deals");
  expect(deals.getByRole("link", { name: "Store rollout" })).toHaveAttribute("href", "/deals/7");
  const row = deals.getByRole("row", { name: /Store rollout/ });
  expect(row).toHaveTextContent("Proposal");
  expect(row).toHaveTextContent("$40,000");
  expect(row).toHaveTextContent("15 Feb 2099");
});

test("the website opens in a new tab, over https when no scheme was typed (O3)", async () => {
  setup();
  await loaded();
  const website = screen.getByRole("link", { name: "acme.example" });
  expect(website).toHaveAttribute("href", "https://acme.example");
  expect(website).toHaveAttribute("target", "_blank");
});

test("a website typed with its scheme is linked as typed", async () => {
  setup({ organization: { ...ACME, website: "http://acme.example" } });
  await loaded();
  expect(screen.getByRole("link", { name: "http://acme.example" })).toHaveAttribute(
    "href",
    "http://acme.example",
  );
});

test("says when there are no contacts or deals yet", async () => {
  setup({ organization: buildOrganizationDetail() });
  await loaded();
  expect(screen.getByText("No contacts here yet.")).toBeInTheDocument();
  expect(screen.getByText("No deals here yet.")).toBeInTheDocument();
});

test("Add contact adds one already linked to this organization (O3)", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Add contact" }));
  const dialog = await screen.findByRole("dialog", { name: "Add contact" });
  const firstName = within(dialog).getByRole("textbox", { name: "First name" });
  await waitFor(() => expect(firstName).toHaveFocus());
  await user.type(firstName, "Gil");
  await user.type(within(dialog).getByRole("textbox", { name: "Last name" }), "Hart");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0]).toMatchObject({
    method: "POST",
    path: "/contacts",
    body: { first_name: "Gil", organization_id: 1, status: "lead" },
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Add deal adds one already linked to this organization (O3)", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(name).toHaveFocus());
  await user.type(name, "Support plan");
  await user.type(within(dialog).getByRole("textbox", { name: "Value (USD)" }), "5000");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0]).toMatchObject({
    method: "POST",
    path: "/deals",
    body: { name: "Support plan", organization_id: 1 },
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Edit opens the form filled in with the name focused, and saves the change", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(name).toHaveFocus());
  expect(within(dialog).getByRole("textbox", { name: "Notes" })).toHaveValue(
    "Renews every spring.",
  );
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0]).toMatchObject({ method: "PATCH", path: "/organizations/1" });
});

test("Delete returns to the list and doesn't ask for the deleted record again", async () => {
  const { user, api } = setup({ handle: () => ({ status: 204 }) });
  await loaded();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Acme Corp?" });
  await within(dialog).findByText(/2 contacts and 1 deal/);
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
  await waitFor(() => expect(currentLocation()).toBe("/organizations"));
  const afterDelete = api.calls.slice(api.calls.findIndex((c) => c.method === "DELETE") + 1);
  expect(afterDelete.map((c) => c.path)).not.toContain("/organizations/1");
});

test.each(["/organizations/999", "/organizations/abc"])(
  "%s shows Not found (G1)",
  async (route) => {
    setup({ route });
    expect(await screen.findByRole("heading", { name: /not found/i })).toBeInTheDocument();
  },
);

test("a failure other than not-found shows the message", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  renderPage("/organizations/:id", "/organizations/1", <OrganizationPage />);
  expect(await screen.findByText(/Can't reach Accountable's server/)).toBeInTheDocument();
});

test("the header says who added the organization (U8)", async () => {
  setup();
  await loaded();
  expect(fact("Added by")).toHaveTextContent("Rowan Achebe1 Nov 2026");
  expect(screen.queryByText("Last changed by")).not.toBeInTheDocument();
});
