import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { localTime } from "../../lib/format";
import type { TimelineEntry } from "../../lib/types";
import { GETS, KAI } from "../../test/fixtures";
import { buildActivityEntry, buildStageChangeEntry } from "../../test/recordFixtures";
import { fakeApi, renderWithApp, type Call } from "../../test/render";
import { Timeline } from "./Timeline";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

type Reply = { status: number; body?: unknown } | undefined;

// The clock is frozen on 10 Nov 2026; timers stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 10, 12, 0));
});
afterEach(() => vi.useRealTimers());

function setup(
  entries: TimelineEntry[] | undefined,
  handle?: (call: Call) => Reply | Promise<Reply>,
) {
  const api = fakeApi(GETS, handle);
  renderWithApp(<Timeline entries={entries} target={{ contact_id: 3 }} targetName="Cara Diaz" />);
  return { user: userEvent.setup(), api };
}

const items = () => screen.getAllByRole("listitem").filter((li) => li.closest("ol"));
const tick = () => screen.getByRole("checkbox", { name: /Follow-up on .* done/ });
const followUp = (overrides: Partial<TimelineEntry> = {}) =>
  buildActivityEntry({ follow_up_date: "2026-11-20", ...overrides });

test("says when it is loading, and when nothing is logged", () => {
  setup(undefined);
  expect(screen.getByText("Loading…")).toBeInTheDocument();
});

test("says when nothing is logged yet", () => {
  setup([]);
  expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
});

test("shows activities and stage changes in the order given (A4)", async () => {
  setup([
    buildActivityEntry({ type: "email", description: "Sent the proposal" }),
    buildStageChangeEntry({ deal_id: 7, deal_name: "Store rollout", from_other_record: true }),
  ]);
  await waitFor(() => expect(items()).toHaveLength(2));
  expect(items()[0]).toHaveTextContent("Sent the proposal");
  expect(items()[0]).toHaveTextContent("Email");
  expect(items()[0]).toHaveTextContent(localTime("2026-11-02T09:30:00Z"));
  expect(items()[1]).toHaveTextContent("Moved from Qualified to Proposal");
  expect(within(items()[1]).getByRole("link", { name: "Store rollout" })).toHaveAttribute(
    "href",
    "/deals/7",
  );
});

test("an entry from another contact names them", () => {
  setup([buildActivityEntry({ contact_id: 2, contact_name: "Ben Cole", from_other_record: true })]);
  expect(screen.getByRole("link", { name: "Ben Cole" })).toHaveAttribute("href", "/contacts/2");
});

test.each([
  ["2026-11-20", false, "Follow up 20 Nov"],
  ["2026-11-10", false, "Follow up 10 Nov · today"],
  ["2026-11-08", false, "Follow up 8 Nov · overdue"],
  ["2026-11-08", true, "Follow up 8 Nov"],
])("a follow-up on %s (done: %s) reads '%s' (A3)", (date, done, label) => {
  setup([followUp({ follow_up_date: date, follow_up_done: done })]);
  expect(screen.getByText(label, { exact: true })).toBeInTheDocument();
  expect(tick()).toHaveProperty("checked", done);
});

test("ticking a follow-up marks it done at once", async () => {
  let release: (reply: Reply) => void = () => {};
  const { user, api } = setup([followUp()], () => new Promise<Reply>((r) => (release = r)));
  await user.click(tick());
  expect(tick()).toBeChecked();
  expect(api.writes()).toEqual([
    { method: "PATCH", path: "/activities/31", body: { follow_up_done: true } },
  ]);

  release({ status: 200, body: {} });
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
  expect(tick()).toBeChecked();
});

test("unticking a follow-up opens it again", async () => {
  const { user, api } = setup([followUp({ follow_up_done: true })]);
  await user.click(tick());
  expect(await screen.findByText("Follow-up open again")).toBeInTheDocument();
  expect(tick()).not.toBeChecked();
  expect(api.writes()[0].body).toEqual({ follow_up_done: false });
});

test("the tick goes back when the save fails", async () => {
  let release: (reply: Reply) => void = () => {};
  const { user } = setup([followUp()], () => new Promise<Reply>((r) => (release = r)));
  await user.click(tick());
  expect(tick()).toBeChecked();

  release({ status: 500 });

  await waitFor(() => expect(tick()).not.toBeChecked());
  expect(screen.getByText("Not saved. Something went wrong on the server")).toBeInTheDocument();
});

test("a done tick also goes back when reopening fails", async () => {
  const { user } = setup([followUp({ follow_up_done: true })], () => ({ status: 500 }));
  await user.click(tick());
  expect(await screen.findByText(/^Not saved\./)).toBeInTheDocument();
  expect(tick()).toBeChecked();
});

test("Log activity opens the form for this record with the description focused (A2)", async () => {
  const { user } = setup([]);
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  const dialog = await screen.findByRole("dialog", { name: "Log activity for Cara Diaz" });
  await waitFor(() =>
    expect(within(dialog).getByRole("textbox", { name: "Description" })).toHaveFocus(),
  );
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Edit opens the activity filled in and saves the change (A3)", async () => {
  const { user, api } = setup([followUp()]);
  await user.click(screen.getByRole("button", { name: /^Edit call from/ }));
  const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
  const description = within(dialog).getByRole("textbox", { name: "Description" });
  await waitFor(() => expect(description).toHaveFocus());
  expect(description).toHaveValue("Talked through pricing");
  expect(within(dialog).getByRole("radio", { name: "Call" })).toBeChecked();
  expect(within(dialog).getByLabelText(/Follow-up date/)).toHaveValue("2026-11-20");

  await user.type(description, " again");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Activity saved")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({
    method: "PATCH",
    path: "/activities/31",
    body: { description: "Talked through pricing again" },
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

async function openDelete(handle: (call: Call) => Reply) {
  const context = setup([buildActivityEntry()], handle);
  await context.user.click(screen.getByRole("button", { name: /^Delete call from/ }));
  const dialog = await screen.findByRole("dialog", { name: /^Delete the call from/ });
  return { ...context, dialog };
}

test("Delete asks first, then removes the activity (A3, G4)", async () => {
  const { user, api, dialog } = await openDelete(() => ({ status: 204 }));
  expect(dialog).toHaveTextContent("The activity and its follow-up will be removed.");
  expect(api.writes()).toHaveLength(0);

  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
  expect(api.writes()).toEqual([{ method: "DELETE", path: "/activities/31", body: undefined }]);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Cancel keeps the activity", async () => {
  const { user, api, dialog } = await openDelete(() => ({ status: 204 }));
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(api.writes()).toHaveLength(0);
});

test("a failed delete says so and keeps the confirmation open", async () => {
  const { user, dialog } = await openDelete(() => ({ status: 500 }));
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Something went wrong on the server")).toBeInTheDocument();
  expect(dialog).toBeInTheDocument();
});

test("each activity shows who logged it, and stage changes show no one (U8)", () => {
  setup([
    buildActivityEntry({ id: 1, created_by: KAI }),
    buildStageChangeEntry(),
    buildActivityEntry({ id: 2, created_by: null, description: "From before sign-in" }),
  ]);

  const [logged, change, older] = items();
  expect(within(logged!).getByRole("img", { name: "Kai Moreno" })).toHaveTextContent("KM");
  expect(within(change!).queryByRole("img")).not.toBeInTheDocument();
  expect(within(older!).queryByRole("img")).not.toBeInTheDocument();
});
