import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { toLocalInput } from "../../lib/format";
import { GETS } from "../../test/fixtures";
import { fakeApi, renderWithApp } from "../../test/render";
import { ActivityForm, type EditableActivity } from "./ActivityForm";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

function setup(activity?: EditableActivity) {
  const api = fakeApi(GETS);
  renderWithApp(
    <ActivityForm
      open
      onOpenChange={() => {}}
      target={{ contact_id: 3 }}
      targetName="Cara Diaz"
      activity={activity}
    />,
  );
  return { user: userEvent.setup(), api };
}

const save = () => screen.getByRole("button", { name: "Save" });
const when = () => screen.getByLabelText(/When/) as HTMLInputElement;
const followUp = () => screen.getByLabelText(/Follow-up date/) as HTMLInputElement;

test("type and description are required (A1)", async () => {
  const { user, api } = setup();
  await user.click(save());
  expect(await screen.findByText("Choose a type")).toBeInTheDocument();
  expect(screen.getByText("Describe what happened")).toBeInTheDocument();
  expect(api.writes()).toHaveLength(0);

  await user.click(screen.getByRole("radio", { name: "Call" }));
  await user.type(screen.getByRole("textbox", { name: "Description" }), "Talked through pricing");
  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0]).toMatchObject({
    method: "POST",
    path: "/activities",
    body: {
      type: "call",
      description: "Talked through pricing",
      contact_id: 3,
      follow_up_date: null,
      follow_up_done: false,
    },
  });
});

test("when it happened defaults to now and can't be in the future (A1)", async () => {
  const { user, api } = setup();
  const now = toLocalInput(new Date());
  expect(when().value <= now).toBe(true);

  await user.click(screen.getByRole("radio", { name: "Note" }));
  await user.type(screen.getByRole("textbox", { name: "Description" }), "Sent the contract");
  fireEvent.change(when(), {
    target: { value: toLocalInput(new Date(Date.now() + 2 * 86_400_000)) },
  });
  await user.click(save());
  expect(await screen.findByText("This can't be in the future")).toBeInTheDocument();
  expect(api.writes()).toHaveLength(0);
});

test("'done' appears only with a follow-up date, and clearing the date clears it (A1)", async () => {
  const { user, api } = setup();
  expect(screen.queryByRole("checkbox", { name: "Follow-up done" })).not.toBeInTheDocument();

  fireEvent.change(followUp(), { target: { value: "2099-01-10" } });
  const done = await screen.findByRole("checkbox", { name: "Follow-up done" });
  await user.click(done);
  expect(done).toBeChecked();

  fireEvent.change(followUp(), { target: { value: "" } });
  expect(screen.queryByRole("checkbox", { name: "Follow-up done" })).not.toBeInTheDocument();

  await user.click(screen.getByRole("radio", { name: "Email" }));
  await user.type(screen.getByRole("textbox", { name: "Description" }), "Asked for references");
  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0].body).toMatchObject({ follow_up_date: null, follow_up_done: false });
});

test("editing keeps the time unless it's changed, and sends no parent", async () => {
  const { user, api } = setup({
    id: 12,
    type: "call",
    description: "First call",
    occurred_at: "2026-11-02T09:30:45Z",
    follow_up_date: "2099-01-10",
    follow_up_done: false,
  });
  expect(screen.getByRole("radio", { name: "Call" })).toHaveAttribute("aria-checked", "true");
  await user.click(screen.getByRole("checkbox", { name: "Follow-up done" }));
  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  const write = api.writes()[0];
  expect(write).toMatchObject({
    method: "PATCH",
    path: "/activities/12",
    body: { follow_up_done: true, follow_up_date: "2099-01-10" },
  });
  expect(write.body).not.toHaveProperty("occurred_at");
  expect(write.body).not.toHaveProperty("contact_id");
});

test("opens with the description focused", async () => {
  setup();
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Description" })).toHaveFocus());
});

test("the arrow keys move between types, wrapping round", async () => {
  const { user } = setup();
  const radio = (name: string) => screen.getByRole("radio", { name });
  await user.click(radio("Note"));
  await user.keyboard("{ArrowRight}");
  expect(radio("Call")).toBeChecked();
  expect(radio("Call")).toHaveFocus();
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(radio("Note")).toBeChecked();
  await user.keyboard("{ArrowLeft}");
  expect(radio("Email")).toBeChecked();
  await user.keyboard("{ArrowUp}");
  expect(radio("Call")).toBeChecked();
});

test("a changed time is sent", async () => {
  const { user, api } = setup({
    id: 12,
    type: "note",
    description: "First note",
    occurred_at: "2026-01-02T09:30:45Z",
    follow_up_date: null,
    follow_up_done: false,
  });
  fireEvent.change(when(), { target: { value: "2026-01-05T08:15" } });
  await user.click(save());
  await waitFor(() => expect(api.writes()).toHaveLength(1));
  expect(api.writes()[0].body).toMatchObject({
    occurred_at: new Date(2026, 0, 5, 8, 15).toISOString(),
  });
});
