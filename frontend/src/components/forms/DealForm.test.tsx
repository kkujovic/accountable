import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { keys } from "../../api/keys";
import { todayPlain } from "../../lib/format";
import type { Deal } from "../../lib/types";
import { CONTACTS, DEAL, GETS, META, ORGANIZATIONS } from "../../test/fixtures";
import { fakeApi, renderWithApp, type Call } from "../../test/render";
import { DealForm, type DealDefaults } from "./DealForm";

function setup({ deal, defaults, handle }: { deal?: Deal; defaults?: DealDefaults; handle?: (c: Call) => { status: number; body?: unknown } | undefined } = {}) {
  const api = fakeApi(GETS, handle);
  const onOpenChange = vi.fn();
  renderWithApp(<DealForm open onOpenChange={onOpenChange} deal={deal} defaults={defaults} />, {
    seed: [[keys.meta, META], [keys.organizations, ORGANIZATIONS], [keys.contacts, CONTACTS]],
  });
  return { user: userEvent.setup(), api, onOpenChange };
}

const stage = () => screen.getByRole("combobox", { name: "Stage" }) as HTMLSelectElement;
const probability = () => screen.getByRole("textbox", { name: "Probability (%)" }) as HTMLInputElement;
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
    body: { name: "Store rollout phase 2", probability: 60, value_cents: 4_500_000, stage: "proposal" },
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
  const { user, api } = setup({ deal: { ...DEAL, organization_id: null, organization_name: null } });
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("No organization");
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
    "Enter the deal's name", "Choose an organization", "Enter the deal's value", "Choose a close date",
  ]);
  expect(api.writes()).toHaveLength(0);
});

test("the main contact list puts the organization's contacts first (D1)", async () => {
  const { user } = setup({ defaults: { organization_id: 1 } });
  await user.click(screen.getByRole("combobox", { name: "Main contact" }));
  const listbox = await screen.findByRole("listbox");
  const names = within(listbox).getAllByRole("option").map((o) => o.textContent);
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
    handle: () => ({ status: 422, body: { detail: [{ loc: ["body", "value_cents"], msg: "Value error, That's more than the server accepts" }] } }),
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
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Why was it lost?" })).not.toBeInTheDocument());
  expect(api.writes()).toHaveLength(1); // only the deal's save
});
