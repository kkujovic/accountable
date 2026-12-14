import { screen } from "@testing-library/react";
import { renderWithApp } from "../../test/render";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

test("says the check failed and keeps Delete off when the impact can't be loaded (G4)", async () => {
  renderWithApp(
    <ConfirmDeleteDialog
      open
      onOpenChange={vi.fn()}
      name="Acme Corp"
      impactKey={["impact", "organization", 1]}
      loadImpact={() => Promise.reject(new Error("offline"))}
      describe={() => "Nothing else changes."}
      onConfirm={vi.fn()}
    />,
  );
  expect(
    await screen.findByText("Couldn't check what's linked to it. Close this and try again."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
});
