import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { ORGANIZATIONS } from "../../test/fixtures";
import { fakeApi, renderWithApp, type Call } from "../../test/render";
import { OrganizationForm } from "./OrganizationForm";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

function setup({
  organization,
  handle,
}: {
  organization?: (typeof ORGANIZATIONS)[number];
  handle?: (call: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi({}, handle);
  const onOpenChange = vi.fn();
  const onSaved = vi.fn();
  renderWithApp(
    <OrganizationForm
      open
      onOpenChange={onOpenChange}
      organization={organization}
      onSaved={onSaved}
    />,
  );
  return { user: userEvent.setup(), api, onOpenChange, onSaved };
}

const field = (name: string) => screen.getByRole("textbox", { name });
const save = () => screen.getByRole("button", { name: "Save" });

test("opens with the name focused", async () => {
  setup();
  await waitFor(() => expect(field("Name")).toHaveFocus());
});

test("adding sends what was typed, with blanks left empty (O1)", async () => {
  const { user, api, onOpenChange, onSaved } = setup();
  expect(screen.getByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
  await user.type(field("Name"), "Northwind");
  await user.type(field("Industry"), "Logistics");
  await user.click(save());

  expect(await screen.findByText("Organization added")).toBeInTheDocument();
  expect(api.writes()).toEqual([
    {
      method: "POST",
      path: "/organizations",
      body: { name: "Northwind", industry: "Logistics", website: null, notes: null },
    },
  ]);
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 999 }));
});

test("editing starts from the organization and changes that one", async () => {
  const { user, api } = setup({ organization: { ...ORGANIZATIONS[0], notes: "Spring renewal" } });
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  await waitFor(() => expect(field("Name")).toHaveFocus());
  expect(field("Name")).toHaveValue("Acme Corp");
  expect(field("Industry")).toHaveValue("Retail");
  expect(field("Notes")).toHaveValue("Spring renewal");

  await user.type(field("Website"), "acme.example");
  await user.click(save());

  expect(await screen.findByText("Organization saved")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({
    method: "PATCH",
    path: "/organizations/1",
    body: { name: "Acme Corp", website: "acme.example", notes: "Spring renewal" },
  });
});

test("the name is required (G5)", async () => {
  const { user, api } = setup();
  await user.type(field("Name"), "   ");
  await user.click(save());
  expect(await screen.findByText("Enter the organization's name")).toBeInTheDocument();
  expect(field("Name")).toHaveAttribute("aria-invalid", "true");
  expect(api.writes()).toHaveLength(0);
});

test.each([
  [{ status: 500 }, "Not saved. Something went wrong on the server."],
  [{ status: 409, body: { detail: "That name is taken." } }, "Not saved. That name is taken."],
  [
    { status: 422, body: { detail: [{ loc: ["body", "owner_id"], msg: "Unknown field" }] } },
    "Not saved. Some fields need attention.",
  ],
])("a failed save (%o) says so and keeps what was typed (G5)", async (reply, message) => {
  const { user, onOpenChange } = setup({ handle: () => reply });
  await user.type(field("Name"), "Northwind");
  await user.click(save());

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(field("Name")).toHaveValue("Northwind");
  expect(onOpenChange).not.toHaveBeenCalled();
});

test("says so when the server can't be reached", async () => {
  const { user } = setup();
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  await user.type(field("Name"), "Northwind");
  await user.click(save());
  expect(await screen.findByRole("alert")).toHaveTextContent(/Can't reach Accountable's server/);
});

test("Cancel and the close button both close without saving", async () => {
  const { user, api, onOpenChange } = setup();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  expect(api.writes()).toHaveLength(0);
});
