import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ROWAN } from "../../test/fixtures";
import { renderWithApp } from "../../test/render";
import { PersonBadge } from "./PersonBadge";

test("shows the initials, with the name as its accessible name (U8)", () => {
  renderWithApp(<PersonBadge person={ROWAN} />);

  const badge = screen.getByRole("img", { name: "Rowan Achebe" });
  expect(badge).toHaveTextContent("RA");
});

test("the name shows in a tooltip on hover", async () => {
  renderWithApp(<PersonBadge person={ROWAN} size="large" />);

  await userEvent.setup().hover(screen.getByRole("img", { name: "Rowan Achebe" }));

  expect(await screen.findByRole("tooltip")).toHaveTextContent("Rowan Achebe");
});
