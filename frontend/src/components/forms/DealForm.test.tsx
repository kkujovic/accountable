import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { keys } from "../../api/keys";
import { addDays, todayPlain } from "../../lib/format";
import type { Deal } from "../../lib/types";
import { CONTACTS, DEAL, GETS, META, ORGANIZATIONS } from "../../test/fixtures";
import { fakeApi, renderWithApp, type Call } from "../../test/render";
import { DealForm, type DealDefaults } from "./DealForm";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

function setup({
  deal,
  defaults,
  handle,
}: {
  deal?: Deal;
  defaults?: DealDefaults;
  handle?: (c: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi(GETS, handle);
  const onOpenChange = vi.fn();
  renderWithApp(<DealForm open onOpenChange={onOpenChange} deal={deal} defaults={defaults} />, {
    seed: [
      [keys.meta, META],
      [keys.organizations, ORGANIZATIONS],
      [keys.contacts, CONTACTS],
    ],
  });
  return { user: userEvent.setup(), api, onOpenChange };
}

const stage = () => screen.getByRole("combobox", { name: "Stage" }) as HTMLSelectElement;
const probability = () =>
  screen.getByRole("textbox", { name: "Probability (%)" }) as HTMLInputElement;
const closeDate = () => screen.getByLabelText(/Close date/) as HTMLInputElement;
const value = () => screen.getByRole("textbox", { name: "Value (USD)" }) as HTMLInputElement;
const save = () => screen.getByRole("button", { name: "Save" });

test("changing the stage updates probability and close date on screen (D13)", async () => {
  const { user } = setup({ deal: DEAL });
  expect(probability()).toHaveValue("50");

  await user.selectOptions(stage(), "negotiation");
  expect(probability()).toHaveValue("75");
  expect(closeDate()).toHaveValue("2099-02-15");

  await user.selectOptions(stage(), "won");
  expect(probability()).toHaveValue("100");
  expect(closeDate()).toHaveValue(todayPlain());

  await user.selectOptions(stage(), "lost");
  expect(probability()).toHaveValue("0");
  expect(closeDate()).toHaveValue(todayPlain());

  // Back to an open stage: the close date Won replaced comes back.
  await user.selectOptions(stage(), "qualified");
  expect(probability()).toHaveValue("25");
  expect(closeDate()).toHaveValue("2099-02-15");

  // Back to where it started: what it had.
  await user.selectOptions(stage(), "proposal");
  expect(probability()).toHaveValue("50");
});

test("leaving a Won or Lost picked on a closed deal puts back the deal's close date (D13)", async () => {
  const { user } = setup({
    deal: { ...DEAL, stage: "won", probability: 100, close_date: "2026-01-20" },
  });
  await user.selectOptions(stage(), "lost");
  expect(closeDate()).toHaveValue(todayPlain());

  await user.selectOptions(stage(), "proposal");
  expect(closeDate()).toHaveValue("2026-01-20");
});

test("reopening a closed deal keeps a close date typed before the stage changed", async () => {
  const { user } = setup({ deal: { ...DEAL, stage: "won", probability: 100 } });
  fireEvent.change(closeDate(), { target: { value: "2099-07-01" } });
  await user.selectOptions(stage(), "proposal");
  expect(closeDate()).toHaveValue("2099-07-01");
});

test("a hand-set probability survives other edits, until the stage changes (D8)", async () => {
  const { user, api } = setup({ deal: DEAL });
  await user.clear(probability());
  await user.type(probability(), "60");
  await user.type(screen.getByRole("textbox", { name: "Name" }), " phase 2");
  await user.clear(value());
  await user.type(value(), "45000");
  expect(probability()).toHaveValue("60");

  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0]).toMatchObject({
    method: "PATCH",
    path: "/deals/7",
    body: {
      name: "Store rollout phase 2",
      probability: 60,
      value_cents: 4_500_000,
      stage: "proposal",
    },
  });

  await user.selectOptions(stage(), "negotiation");
  expect(probability()).toHaveValue("75");
});

test("probability is read-only on Won and Lost (Concern 9)", async () => {
  const { user } = setup({ deal: DEAL });
  expect(probability()).not.toHaveAttribute("readonly");
  await user.selectOptions(stage(), "won");
  expect(probability()).toHaveAttribute("readonly");
  expect(screen.getByText("Always 100% for Won deals.")).toBeInTheDocument();
  await user.selectOptions(stage(), "lost");
  expect(probability()).toHaveAttribute("readonly");
  await user.selectOptions(stage(), "new");
  expect(probability()).not.toHaveAttribute("readonly");
});

test("organization is required, including for a deal with no organization (D3)", async () => {
  const { user, api } = setup({
    deal: { ...DEAL, organization_id: null, organization_name: null },
  });
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent(
    "No organization",
  );
  await user.click(save());
  expect(await screen.findByText("Choose an organization")).toBeInTheDocument();
  expect(api.writes()).toHaveLength(0);

  await user.click(screen.getByRole("combobox", { name: "Organization" }));
  await user.click(await screen.findByRole("option", { name: /Zenith Bank/ }));
  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0].body).toMatchObject({ organization_id: 2 });
});

test("a new deal needs a name, organization, value and close date", async () => {
  const { user, api } = setup();
  fireEvent.change(closeDate(), { target: { value: "" } });
  await user.click(save());
  await screen.findByText("Enter the deal's name");
  expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
    "Enter the deal's name",
    "Choose an organization",
    "Enter the deal's value",
    "Choose a close date",
  ]);
  expect(api.writes()).toHaveLength(0);
});

test("the main contact list puts the organization's contacts first (D1)", async () => {
  const { user } = setup({ defaults: { organization_id: 1 } });
  await user.click(screen.getByRole("combobox", { name: "Main contact" }));
  const listbox = await screen.findByRole("listbox");
  const names = within(listbox)
    .getAllByRole("option")
    .map((o) => o.textContent);
  expect(names[0]).toBe("No main contact");
  expect(names.slice(1, 3)).toEqual(["Ben ColeAcme Corp", "Dan EvansAcme Corp"]);
  expect(names.slice(3)).toEqual(["Anna BergZenith Bank", "Cara Diaz", "Eve FoxZenith Bank"]);
  expect(within(listbox).getByText("At Acme Corp")).toBeInTheDocument();
  expect(within(listbox).getByText("Other contacts")).toBeInTheDocument();
});

test("the value must be $0 or more", async () => {
  const { user, api } = setup({ deal: DEAL });
  await user.clear(value());
  await user.type(value(), "-5");
  await user.click(save());
  expect(await screen.findByText("Enter an amount of $0 or more, like 25000")).toBeInTheDocument();
  expect(api.writes()).toHaveLength(0);

  await user.clear(value());
  await user.type(value(), "0");
  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0].body).toMatchObject({ value_cents: 0 });
});

test("server field errors show beside their fields and the typed values stay (G5)", async () => {
  const { user, onOpenChange } = setup({
    deal: DEAL,
    handle: () => ({
      status: 422,
      body: {
        detail: [
          { loc: ["body", "value_cents"], msg: "Value error, That's more than the server accepts" },
        ],
      },
    }),
  });
  await user.clear(screen.getByRole("textbox", { name: "Name" }));
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Huge deal");
  await user.clear(value());
  await user.type(value(), "99999999999");
  await user.click(save());

  expect(await screen.findByText("That's more than the server accepts")).toBeInTheDocument();
  expect(value()).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText("Not saved. Check the fields marked below.")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Huge deal");
  expect(value()).toHaveValue("99999999999");
  expect(onOpenChange).not.toHaveBeenCalledWith(false);
});

test("a save that makes a deal Lost asks for a reason, and Skip leaves none (D11, Concern 8)", async () => {
  const { user, api } = setup({
    deal: DEAL,
    handle: (c) => ({ status: 200, body: { ...DEAL, ...(c.body as object), stage: "lost" } }),
  });
  await user.selectOptions(stage(), "lost");
  await user.click(save());
  const dialog = await screen.findByRole("dialog", { name: "Why was it lost?" });
  await user.click(within(dialog).getByRole("button", { name: "Skip" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog", { name: "Why was it lost?" })).not.toBeInTheDocument(),
  );
  expect(api.writes()).toHaveLength(1); // only the deal's save
});

test("opens with the name focused", async () => {
  setup();
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus());
});

test("opening a searchable select inside the form focuses its search box", async () => {
  const { user } = setup();
  await user.click(screen.getByRole("combobox", { name: "Organization" }));
  await waitFor(() => expect(screen.getByPlaceholderText("Search organizations")).toHaveFocus());
});

test("a new deal starts at New, closing 30 days ahead (D1)", async () => {
  setup();
  expect(screen.getByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  expect(stage()).toHaveValue("new");
  expect(probability()).toHaveValue("10");
  expect(closeDate()).toHaveValue(addDays(todayPlain(), 30));
});

test("a new deal takes the stage it was opened with (P7)", () => {
  setup({ defaults: { stage: "negotiation" } });
  expect(stage()).toHaveValue("negotiation");
  expect(probability()).toHaveValue("75");
});

test("adding a deal sends what was chosen and typed", async () => {
  const { user, api, onOpenChange } = setup({
    defaults: { organization_id: 1, main_contact_id: 2 },
  });
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Support plan");
  await user.type(value(), "$12,500.50");
  await user.click(save());

  expect(await screen.findByText("Deal added")).toBeInTheDocument();
  expect(api.writes()).toEqual([
    {
      method: "POST",
      path: "/deals",
      body: {
        name: "Support plan",
        organization_id: 1,
        main_contact_id: 2,
        stage: "new",
        value_cents: 1_250_050,
        probability: 10,
        close_date: addDays(todayPlain(), 30),
        lost_reason: null,
      },
    },
  ]);
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

test("the expected revenue follows the value and probability as they're typed (D1)", async () => {
  const { user } = setup();
  expect(screen.queryByText(/Expected revenue/)).not.toBeInTheDocument();
  await user.type(value(), "20000");
  expect(screen.getByText(/Expected revenue/)).toHaveTextContent("$2,000");
  await user.clear(probability());
  await user.type(probability(), "50");
  expect(screen.getByText(/Expected revenue/)).toHaveTextContent("$10,000");
});

test("a lost deal's reason can be changed, and no dialog asks again (Concern 8)", async () => {
  const lost: Deal = { ...DEAL, stage: "lost", probability: 0, lost_reason: "Too dear" };
  const { user, api } = setup({ deal: lost, handle: () => ({ status: 200, body: lost }) });
  const reason = screen.getByRole("textbox", { name: "Lost reason" });
  expect(reason).toHaveValue("Too dear");
  await user.clear(reason);
  await user.type(reason, "  Budget was cut ");
  await user.click(save());

  expect(await screen.findByText("Deal saved")).toBeInTheDocument();
  expect(api.writes()[0].body).toMatchObject({ lost_reason: "Budget was cut" });
  expect(screen.queryByRole("dialog", { name: "Why was it lost?" })).not.toBeInTheDocument();
});

test("reopening a lost deal drops its reason (D11)", async () => {
  const { user, api } = setup({
    deal: { ...DEAL, stage: "lost", probability: 0, lost_reason: "Too dear" },
  });
  await user.selectOptions(stage(), "proposal");
  expect(screen.queryByRole("textbox", { name: "Lost reason" })).not.toBeInTheDocument();
  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0].body).toMatchObject({
    stage: "proposal",
    probability: 50,
    close_date: "2099-02-15",
    lost_reason: null,
  });
});

test("adding a deal straight to Lost asks for a reason (Concern 14)", async () => {
  const { user } = setup({
    defaults: { organization_id: 1 },
    handle: (c) => ({ status: 200, body: { ...DEAL, ...(c.body as object) } }),
  });
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Missed tender");
  await user.type(value(), "1000");
  await user.selectOptions(stage(), "lost");
  expect(screen.getByText("You can give a reason after saving.")).toBeInTheDocument();
  await user.click(save());

  const dialog = await screen.findByRole("dialog", { name: "Why was it lost?" });
  expect(dialog).toHaveTextContent("Missed tender is now Lost.");
});

test("Cancel closes without saving", async () => {
  const { user, api, onOpenChange } = setup({ deal: DEAL });
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(api.writes()).toHaveLength(0);
});
