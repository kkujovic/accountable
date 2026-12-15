import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { KAI, CONTACTS, GETS } from "../test/fixtures";
import { buildDealDetail, buildStageChangeEntry } from "../test/recordFixtures";
import { fact, renderPage } from "../test/recordPage";
import { currentLocation, fakeApi, type Call } from "../test/render";
import { DealPage } from "./DealPage";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

function setup({
  deal = buildDealDetail({ main_contact: { ...CONTACTS[1], job_title: "Buyer" } }),
  route = "/deals/7",
  handle,
}: {
  deal?: ReturnType<typeof buildDealDetail>;
  route?: string;
  handle?: (call: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi(
    {
      ...GETS,
      "/deals/7": deal,
      "/deals/7/timeline": [buildStageChangeEntry()],
      "/deals/7/delete-impact": { activities: 2, stage_changes: 1 },
    },
    handle,
  );
  renderPage("/deals/:id", route, <DealPage />);
  return { user: userEvent.setup(), api };
}

const loaded = () => screen.findByRole("heading", { level: 1, name: "Store rollout" });
const panel = (name: string) => within(screen.getByRole("region", { name }));

test("shows the figures, linked records and timeline (D5)", async () => {
  setup();
  await loaded();
  expect(fact("Value")).toHaveTextContent("$40,000");
  expect(fact("Probability")).toHaveTextContent("50%");
  expect(fact("Expected revenue")).toHaveTextContent("$20,000");
  expect(fact("Close date")).toHaveTextContent("15 Feb 2099");
  expect(panel("Organization").getByRole("link", { name: "Acme Corp" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  const contact = panel("Main contact");
  expect(contact.getByRole("link", { name: "Ben Cole" })).toHaveAttribute("href", "/contacts/2");
  expect(contact.getByText("Buyer")).toBeInTheDocument();
  expect(contact.getByText("Lead")).toBeInTheDocument();
  expect(
    await panel("Timeline").findByText("Moved from Qualified to Proposal"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Lost reason/)).not.toBeInTheDocument();
});

test("a late deal says by how many days (D4)", async () => {
  setup({ deal: buildDealDetail({ is_late: true, days_late: 3 }) });
  await loaded();
  expect(screen.getByText("Late by 3 days")).toBeInTheDocument();
});

test("says when there is no organization and no main contact (D3)", async () => {
  setup({
    deal: buildDealDetail({
      organization: null,
      organization_id: null,
      organization_name: null,
      main_contact: null,
      main_contact_id: null,
      main_contact_name: null,
    }),
  });
  await loaded();
  expect(fact("Organization")).toHaveTextContent("No organization");
  expect(screen.getByText("No organization. Edit the deal to choose one.")).toBeInTheDocument();
  expect(screen.getByText("No main contact.")).toBeInTheDocument();
});

test("a lost deal shows its reason (D11)", async () => {
  setup({ deal: buildDealDetail({ stage: "lost", lost_reason: "Budget was cut" }) });
  await loaded();
  expect(screen.getByText("Budget was cut")).toBeInTheDocument();
});

test("a lost deal with no reason says how to add one", async () => {
  setup({ deal: buildDealDetail({ stage: "lost" }) });
  await loaded();
  expect(screen.getByText("none given. Edit the deal to add one.")).toBeInTheDocument();
});

test("Edit opens the form filled in with the name focused, and saves", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(name).toHaveFocus());
  expect(name).toHaveValue("Store rollout");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Deal saved")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({ method: "PATCH", path: "/deals/7" });
});

test("Log activity logs on this deal (A1, A2)", async () => {
  const { user, api } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  const dialog = await screen.findByRole("dialog", { name: "Log activity for Store rollout" });
  await user.click(within(dialog).getByRole("radio", { name: "Call" }));
  await user.type(within(dialog).getByRole("textbox", { name: "Description" }), "Agreed the scope");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0]).toMatchObject({ path: "/activities", body: { deal_id: 7 } });
  expect(api.writes()[0].body).not.toHaveProperty("contact_id");
});

test("Delete says what goes with it, then returns to the list (D6)", async () => {
  const { user, api } = setup({ handle: () => ({ status: 204 }) });
  await loaded();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Store rollout?" });
  expect(
    await within(dialog).findByText(
      "Store rollout has 2 activities and 1 stage change. They will be deleted too.",
    ),
  ).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  await waitFor(() => expect(currentLocation()).toBe("/deals"));
  const afterDelete = api.calls.slice(api.calls.findIndex((c) => c.method === "DELETE") + 1);
  expect(afterDelete.map((c) => c.path)).not.toContain("/deals/7");
});

test.each(["/deals/999", "/deals/abc"])("%s shows Not found (G1)", async (route) => {
  setup({ route });
  expect(await screen.findByRole("heading", { name: /not found/i })).toBeInTheDocument();
});

test("saving a deal as Lost closes the form and asks why, with the reason focused (D11)", async () => {
  const { user, api } = setup({
    handle: (c) => ({ status: 200, body: { ...buildDealDetail(), ...(c.body as object) } }),
  });
  await loaded();
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const form = await screen.findByRole("dialog", { name: "Edit deal" });
  await user.selectOptions(within(form).getByRole("combobox", { name: "Stage" }), "lost");
  await user.click(within(form).getByRole("button", { name: "Save" }));

  const dialog = await screen.findByRole("dialog", { name: "Why was it lost?" });
  const reason = within(dialog).getByRole("textbox", { name: "Lost reason" });
  await waitFor(() => expect(reason).toHaveFocus());
  expect(screen.queryByRole("dialog", { name: "Edit deal" })).not.toBeInTheDocument();

  await user.type(reason, "Budget was cut");
  await user.click(within(dialog).getByRole("button", { name: "Save reason" }));

  expect(await screen.findByText("Reason saved")).toBeInTheDocument();
  expect(api.writes()[1]).toMatchObject({
    path: "/deals/7",
    body: { lost_reason: "Budget was cut" },
  });
});

test("a deal changed by someone else shows who added it and who last changed it (U8)", async () => {
  setup({ deal: buildDealDetail({ updated_by: KAI, updated_at: "2026-11-20T10:00:00Z" }) });
  await loaded();
  expect(fact("Added by")).toHaveTextContent("Rowan Achebe1 Nov 2026");
  expect(fact("Last changed by")).toHaveTextContent("Kai Moreno20 Nov 2026");
});
