import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "../../lib/api";
import { renderWithApp } from "../../test/render";
import { RecordHeader, RecordStatus } from "./RecordHeader";
import { isNotFound, LinkedCard, MiniTable, parseId, RecordColumns } from "./RecordParts";

test("a record's header shows its facts, with a dash for an empty one", async () => {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  renderWithApp(
    <RecordHeader
      back={{ to: "/deals", label: "Deals" }}
      eyebrow="Deal"
      title="Store rollout"
      badges={<span>Late</span>}
      facts={[
        { label: "Stage", value: "Proposal" },
        { label: "Phone", value: null },
      ]}
      onEdit={onEdit}
      onDelete={onDelete}
    >
      <p>Some notes</p>
    </RecordHeader>,
  );
  const user = userEvent.setup();

  expect(screen.getByRole("heading", { name: "Store rollout" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals");
  expect(screen.getAllByRole("definition").map((d) => d.textContent)).toEqual(["Proposal", "—"]);
  expect(screen.getByText("Late")).toBeInTheDocument();
  expect(screen.getByText("Some notes")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Edit" }));
  expect(onEdit).toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalled();
});

test.each([
  [null, "Loading…"],
  [new Error("The server is down"), "The server is down"],
  ["odd", "Something went wrong"],
])("the record status for %s reads %s", (error, text) => {
  renderWithApp(<RecordStatus error={error} />);

  expect(screen.getByText(text)).toBeInTheDocument();
});

test("only a 404 from the server means not found", () => {
  expect(isNotFound(new ApiError(404, "Not found"))).toBe(true);
  expect(isNotFound(new ApiError(500, "Broken"))).toBe(false);
  expect(isNotFound(new Error("Not found"))).toBe(false);
});

test.each([
  ["12", 12],
  ["abc", null],
  ["1.5", null],
  [undefined, null],
])("the id %s in the address reads as %s", (raw, id) => {
  expect(parseId(raw)).toBe(id);
});

test("a linked record is a link with its details", () => {
  renderWithApp(
    <RecordColumns
      left={
        <LinkedCard
          title="Organization"
          to="/organizations/1"
          name="Acme Corp"
          lines={["Retail", null]}
          empty="No organization."
        />
      }
      right={<p>Timeline</p>}
    />,
  );
  const card = screen.getByRole("region", { name: "Organization" });

  expect(within(card).getByRole("link", { name: "Acme Corp" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  expect(within(card).getByText("Retail")).toBeInTheDocument();
  expect(screen.getByText("Timeline")).toBeInTheDocument();
});

test("with nothing linked the card says so", () => {
  renderWithApp(<LinkedCard title="Main contact" empty="No main contact." />);

  expect(screen.getByText("No main contact.")).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("a small table lists its rows, or says it has none", () => {
  const cells = [(row: { id: number; name: string }) => row.name];
  renderWithApp(
    <>
      <MiniTable
        rows={[{ id: 1, name: "Anna Berg" }]}
        rowKey={(r) => r.id}
        cells={cells}
        empty="Nobody."
      />
      <MiniTable rows={[]} rowKey={() => 0} cells={cells} empty="No deals here yet." />
    </>,
  );

  expect(screen.getByRole("cell", { name: "Anna Berg" })).toBeInTheDocument();
  expect(screen.getByText("No deals here yet.")).toBeInTheDocument();
  expect(screen.queryByText("Nobody.")).not.toBeInTheDocument();
});
