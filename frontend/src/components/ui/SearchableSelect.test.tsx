import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { SearchableSelect, type Option } from "./SearchableSelect";

const OPTIONS: Option[] = [
  { value: 1, label: "Acme Corp", hint: "Retail" },
  { value: 2, label: "Zenith Bank", hint: "Banking" },
];

function setup({
  initial = null,
  noneLabel,
}: { initial?: number | null; noneLabel?: string } = {}) {
  const onChange = vi.fn();
  function Harness() {
    const [value, setValue] = useState<number | null>(initial);
    return (
      <>
        <label htmlFor="org">Organization</label>
        <SearchableSelect
          id="org"
          value={value}
          options={OPTIONS}
          placeholder="Choose an organization"
          searchPlaceholder="Search organizations"
          noneLabel={noneLabel}
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      </>
    );
  }
  render(<Harness />);
  return { user: userEvent.setup(), onChange };
}

const trigger = () => screen.getByRole("combobox", { name: "Organization" });
const search = () => screen.getByPlaceholderText("Search organizations");
const options = () => screen.queryAllByRole("option").map((o) => o.textContent);
const isClosed = () => waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());

test("shows the placeholder until something is chosen", () => {
  setup();
  expect(trigger()).toHaveTextContent("Choose an organization");
  expect(trigger()).toHaveAttribute("aria-expanded", "false");
});

test("opening it focuses the search box and lists every option", async () => {
  const { user } = setup();
  await user.click(trigger());
  await waitFor(() => expect(search()).toHaveFocus());
  expect(options()).toEqual(["Acme CorpRetail", "Zenith BankBanking"]);
});

test("it can be used with the keyboard alone", async () => {
  const { user, onChange } = setup();
  await user.tab();
  expect(trigger()).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(search()).toHaveFocus());

  await user.keyboard("{ArrowDown}{Enter}");

  await isClosed();
  expect(onChange).toHaveBeenCalledWith(2);
  expect(trigger()).toHaveTextContent("Zenith Bank");
  expect(trigger()).toHaveFocus();
});

test("typing narrows the options, by label or hint", async () => {
  const { user } = setup();
  await user.click(trigger());
  await user.type(search(), "bank");
  expect(options()).toEqual(["Zenith BankBanking"]);
  await user.clear(search());
  await user.type(search(), "retail");
  expect(options()).toEqual(["Acme CorpRetail"]);
});

test("says when nothing matches", async () => {
  const { user } = setup();
  await user.click(trigger());
  await user.type(search(), "qqqq");
  expect(screen.getByText("Nothing matches.")).toBeInTheDocument();
  expect(options()).toEqual([]);
});

test("Escape closes it without changing the choice", async () => {
  const { user, onChange } = setup({ initial: 1 });
  await user.click(trigger());
  await user.keyboard("{Escape}");
  await isClosed();
  expect(onChange).not.toHaveBeenCalled();
  expect(trigger()).toHaveTextContent("Acme Corp");
});

test("an optional field can be cleared", async () => {
  const { user, onChange } = setup({ initial: 1, noneLabel: "No organization" });
  await user.click(trigger());
  const list = within(await screen.findByRole("listbox"));
  await user.click(list.getByRole("option", { name: "No organization" }));
  await isClosed();
  expect(onChange).toHaveBeenCalledWith(null);
  expect(trigger()).toHaveTextContent("Choose an organization");
});

test("a required field offers no empty choice", async () => {
  const { user } = setup();
  await user.click(trigger());
  expect(options()).toHaveLength(2);
});
