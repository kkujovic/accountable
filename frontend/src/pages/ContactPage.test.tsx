import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { GETS } from "../test/fixtures";
import { buildActivityEntry, buildContactDetail, buildDeal } from "../test/recordFixtures";
import { fact, renderPage } from "../test/recordPage";
import { currentLocation, fakeApi, type Call } from "../test/render";
import { ContactPage } from "./ContactPage";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

const BEN = buildContactDetail({
  job_title: "Buyer",
  phone: "555-0102",
  deals: [buildDeal()],
});

const FROM_DEAL = buildActivityEntry({
  description: "Sent the proposal",
  type: "email",
  deal_id: 7,
  deal_name: "Store rollout",
  from_other_record: true,
});

function setup({
  contact = BEN,
  route = "/contacts/2",
  handle,
}: {
  contact?: typeof BEN;
  route?: string;
  handle?: (call: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi(
    {
      ...GETS,
      "/contacts/2": contact,
      "/contacts/2/timeline": [FROM_DEAL],
      "/contacts/2/delete-impact": { activities: 2, deals: 1 },
    },
    handle,
  );
  renderPage("/contacts/:id", route, <ContactPage />);
  return { user: userEvent.setup(), api };
}

const loaded = () => screen.findByRole("heading", { level: 1, name: "Ben Cole" });
const panel = (name: string) => within(screen.getByRole("region", { name }));

test("shows the details with the organization and deals linked (C4)", async () => {
  setup();
  await loaded();
  expect(fact("Organization")).toContainElement(
    screen.getAllByRole("link", { name: "Acme Corp" })[0],
  );
  expect(fact("Job title")).toHaveTextContent("Buyer");
  expect(fact("Phone")).toHaveTextContent("555-0102");
  expect(screen.getByRole("link", { name: "ben@example.com" })).toHaveAttribute(
    "href",
    "mailto:ben@example.com",
  );
  expect(panel("Organization").getByRole("link", { name: "Acme Corp" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  expect(panel("Deals").getByRole("link", { name: "Store rollout" })).toHaveAttribute(
    "href",
    "/deals/7",
  );
  const row = panel("Deals").getByRole("row", { name: /Store rollout/ });
  expect(row).toHaveTextContent("Proposal");
  expect(row).toHaveTextContent("$40,000");
});

test("a timeline entry from a deal names it (C5)", async () => {
  setup();
  await loaded();
  const timeline = panel("Timeline");
  expect(await timeline.findByText("Sent the proposal")).toBeInTheDocument();
  expect(timeline.getByRole("link", { name: "Store rollout" })).toHaveAttribute("href", "/deals/7");
});

test("says when there is no organization and no deal", async () => {
  setup({
    contact: buildContactDetail({
      organization: null,
      organization_id: null,
      organization_name: null,
    }),
  });
  await loaded();
  expect(fact("Organization")).toHaveTextContent("No organization");
  expect(screen.getByText("No organization.")).toBeInTheDocument();
  expect(screen.getByText("Not the main contact on any deal.")).toBeInTheDocument();
});

test("Log activity logs on this contact (A1, A2)", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  const dialog = await screen.findByRole("dialog", { name: "Log activity for Ben Cole" });
  const description = within(dialog).getByRole("textbox", { name: "Description" });
  await waitFor(() => expect(description).toHaveFocus());
  await user.click(within(dialog).getByRole("radio", { name: "Note" }));
  await user.type(description, "Prefers mornings");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Activity logged")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({
    method: "POST",
    path: "/activities",
    body: { contact_id: 2, description: "Prefers mornings" },
  });
});

test("Edit opens the form filled in with the first name focused, and saves", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
  const firstName = within(dialog).getByRole("textbox", { name: "First name" });
  await waitFor(() => expect(firstName).toHaveFocus());
  expect(firstName).toHaveValue("Ben");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Contact saved")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({ method: "PATCH", path: "/contacts/2" });
});

test("Delete says what is lost, then returns to the list (C6)", async () => {
  const { user, api } = setup({ handle: () => ({ status: 204 }) });
  await loaded();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Ben Cole?" });
  expect(
    await within(dialog).findByText(
      "2 activities logged on Ben Cole will be deleted. The deal where Ben Cole is the main contact will be kept, with no main contact.",
    ),
  ).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
  await waitFor(() => expect(currentLocation()).toBe("/contacts"));
  const afterDelete = api.calls.slice(api.calls.findIndex((c) => c.method === "DELETE") + 1);
  expect(afterDelete.map((c) => c.path)).not.toContain("/contacts/2");
});

test.each(["/contacts/999", "/contacts/abc"])("%s shows Not found (G1)", async (route) => {
  setup({ route });
  expect(await screen.findByRole("heading", { name: /not found/i })).toBeInTheDocument();
});

test("a contact from before sign-in says so (U8)", async () => {
  setup({ contact: { ...BEN, created_by: null, updated_by: null } });
  await loaded();
  expect(fact("Added by")).toHaveTextContent("Added before sign-in");
});
