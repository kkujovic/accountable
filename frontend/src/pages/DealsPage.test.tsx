import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { GETS } from "../test/fixtures";
import { buildDeal } from "../test/recordFixtures";
import { firstCells, renderPage } from "../test/recordPage";
import { currentLocation, fakeApi, type Call } from "../test/render";
import { DealsPage } from "./DealsPage";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

const DEALS = [
  buildDeal(),
  buildDeal({
    id: 8,
    name: "Old renewal",
    organization_id: null,
    organization_name: null,
    stage: "new",
    value_cents: 1_000_000,
    close_date: "2026-01-05",
    is_late: true,
    days_late: 3,
  }),
  buildDeal({
    id: 9,
    name: "Pilot",
    stage: "lost",
    lost_reason: "Budget was cut",
    value_cents: 500_000,
    close_date: "2026-03-01",
  }),
];

function setup({
  deals = DEALS,
  handle,
}: {
  deals?: typeof DEALS;
  handle?: (call: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi(
    { ...GETS, "/deals": deals, "/deals/7/delete-impact": { activities: 0, stage_changes: 0 } },
    handle,
  );
  renderPage("/deals", "/deals", <DealsPage />);
  return { user: userEvent.setup(), api };
}

const loaded = () => screen.findByRole("row", { name: /Store rollout/ });
const row = (name: RegExp) => screen.getByRole("row", { name });

test("lists deals soonest close date first, with open totals in the header (D2)", async () => {
  setup();
  await loaded();
  expect(firstCells()).toEqual(["Old renewal", "Pilot", "Store rollout"]);
  expect(row(/Store rollout/)).toHaveTextContent("$40,000");
  expect(row(/Store rollout/)).toHaveTextContent("$20,000");
  expect(screen.getByText("3 deals · 2 open")).toBeInTheDocument();
  expect(screen.getByText("$50,000 USD").closest("p")).toHaveTextContent(
    "$50,000 USD in open deals, 1 of them late.",
  );
});

test("marks a late deal and one with no organization (D3, D4)", async () => {
  setup();
  await loaded();
  expect(row(/Old renewal/)).toHaveTextContent("Late · 3d");
  expect(row(/Old renewal/)).toHaveTextContent("No organization");
  expect(row(/Store rollout/)).not.toHaveTextContent("Late");
});

test("sorting by stage follows pipeline order", async () => {
  const { user } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Stage" }));
  expect(firstCells()).toEqual(["Old renewal", "Store rollout", "Pilot"]);
});

test("pressing Enter on a row opens the deal (G3)", async () => {
  const { user } = setup();
  await loaded();
  row(/Store rollout/).focus();
  await user.keyboard("{Enter}");
  expect(currentLocation()).toBe("/deals/7");
});

test("clicking a row opens the deal", async () => {
  const { user } = setup();
  await loaded();
  await user.click(screen.getByText("Old renewal"));
  expect(currentLocation()).toBe("/deals/8");
});

test("the lost reason can be reached with Tab and read in a tooltip (D11)", async () => {
  const { user } = setup();
  await loaded();
  row(/Pilot/).focus();
  await user.tab();
  expect(screen.getByLabelText("Lost: Budget was cut")).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Budget was cut");
});

test("using the lost reason doesn't open the deal", async () => {
  const { user } = setup();
  await loaded();
  const reason = screen.getByLabelText("Lost: Budget was cut");

  await user.click(reason);
  expect(currentLocation()).toBe("/deals");

  reason.focus();
  await user.keyboard("{Enter}");
  await user.keyboard(" ");
  expect(currentLocation()).toBe("/deals");
});

test("Add deal opens an empty form with the name focused", async () => {
  const { user } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(name).toHaveFocus());
  expect(name).toHaveValue("");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Edit on a row opens the form for that deal", async () => {
  const { user } = setup();
  await loaded();
  await user.click(screen.getByRole("button", { name: "Edit Store rollout" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  const name = within(dialog).getByRole("textbox", { name: "Name" });
  await waitFor(() => expect(name).toHaveFocus());
  expect(name).toHaveValue("Store rollout");
  expect(within(dialog).getByRole("textbox", { name: "Value (USD)" })).toHaveValue("40000");
  expect(currentLocation()).toBe("/deals");
});

test("Delete asks first, then deletes (G4)", async () => {
  const { user, api } = setup({ handle: () => ({ status: 204 }) });
  await loaded();
  await user.click(screen.getByRole("button", { name: "Delete Store rollout" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Store rollout?" });
  await within(dialog).findByText("Store rollout has no activities. Nothing else changes.");
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  expect(api.writes()).toEqual([{ method: "DELETE", path: "/deals/7", body: undefined }]);
});

test("with no deals it asks for the first one", async () => {
  setup({ deals: [] });
  expect(await screen.findByText("No deals yet. Add the first one.")).toBeInTheDocument();
});
