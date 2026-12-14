import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GETS } from "../../test/fixtures";
import { fakeApi, renderWithApp } from "../../test/render";
import { LostReasonDialog } from "./LostReasonDialog";

const deal = { id: 7, name: "Harbour expansion" };

function setup({
  waiting = false,
  reply,
}: { waiting?: boolean; reply?: { status: number; body?: unknown } } = {}) {
  const api = fakeApi(GETS, () => reply);
  const onClose = vi.fn();
  renderWithApp(<LostReasonDialog deal={deal} onClose={onClose} waiting={waiting} />);
  return { api, onClose, user: userEvent.setup() };
}

const save = () => screen.getByRole("button", { name: "Save reason" });

test("while the move to Lost is being saved, the reason can be typed but not saved (P4)", async () => {
  const { api, user } = setup({ waiting: true });
  await user.type(
    screen.getByRole("textbox", { name: "Lost reason" }),
    "Went with a cheaper supplier",
  );
  expect(save()).toBeDisabled();
  await user.click(save());
  expect(api.writes()).toHaveLength(0);
});

test("once the move is saved, the reason is saved", async () => {
  const { api, onClose, user } = setup();
  await user.type(
    screen.getByRole("textbox", { name: "Lost reason" }),
    "Went with a cheaper supplier",
  );
  await user.click(save());
  await waitFor(() =>
    expect(api.writes()).toEqual([
      { method: "PATCH", path: "/deals/7", body: { lost_reason: "Went with a cheaper supplier" } },
    ]),
  );
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});

test("a reason the server refuses is not reported as saved", async () => {
  const { onClose, user } = setup({
    reply: {
      status: 422,
      body: {
        detail: [
          {
            loc: ["body", "lost_reason"],
            msg: "Only a lost deal can have a lost reason",
            type: "value_error",
          },
        ],
      },
    },
  });
  await user.type(screen.getByRole("textbox", { name: "Lost reason" }), "Too late");
  await user.click(save());
  expect(
    await screen.findByText("Not saved. Only a lost deal can have a lost reason"),
  ).toBeInTheDocument();
  // "Reason saved" and closing happen together, so the dialog staying open means no false "saved".
  expect(onClose).not.toHaveBeenCalled();
});
