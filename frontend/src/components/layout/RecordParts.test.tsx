import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "../../lib/api";
import { KAI, ROWAN } from "../../test/fixtures";
import { renderWithApp } from "../../test/render";
import { RecordHeader, RecordStatus } from "./RecordHeader";
import {
  isNotFound,
  LinkedCard,
  MiniTable,
  parseId,
  RecordColumns,
  type RecordHistory,
} from "./RecordParts";

const ADDED = "2026-11-03T10:00:00Z";
const UNCHANGED: RecordHistory = {
  created_by: ROWAN,
  updated_by: ROWAN,
  created_at: ADDED,
  updated_at: ADDED,
};

function showHeader(
  history: RecordHistory = UNCHANGED,
  facts = [{ label: "Stage", value: "New" }],
) {
  return renderWithApp(
    <RecordHeader
      back={{ to: "/deals", label: "Deals" }}
      eyebrow="Deal"
      title="Store rollout"
      facts={facts}
      history={history}
      onEdit={() => {}}
      onDelete={() => {}}
    />,
  );
}

/** The header's facts as label and text, in order. */
function facts(): [string, string][] {
  const labels = screen.getAllByRole("term").map((t) => t.textContent ?? "");
  const values = screen.getAllByRole("definition").map((d) => d.textContent ?? "");
  return labels.map((label, i) => [label, values[i]!]);
}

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
      history={UNCHANGED}
      onEdit={onEdit}
      onDelete={onDelete}
    >
      <p>Some notes</p>
    </RecordHeader>,
  );
  const user = userEvent.setup();

  expect(screen.getByRole("heading", { name: "Store rollout" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals");
  expect(screen.getAllByRole("definition").map((d) => d.textContent)).toEqual([
    "Proposal",
    "—",
    "RARowan Achebe3 Nov 2026",
  ]);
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

test("Added by shows the badge, the name and the date (U8)", () => {
  showHeader();

  expect(facts()).toEqual([
    ["Stage", "New"],
    ["Added by", "RARowan Achebe3 Nov 2026"],
  ]);
  expect(screen.getByRole("img", { name: "Rowan Achebe" })).toHaveTextContent("RA");
  expect(screen.getByText("3 Nov 2026")).toHaveAttribute("datetime", ADDED);
});

test("Last changed by shows once the record has changed since it was added (U8)", () => {
  showHeader({ ...UNCHANGED, updated_by: KAI, updated_at: "2026-11-20T09:00:00Z" });

  expect(facts().slice(1)).toEqual([
    ["Added by", "RARowan Achebe3 Nov 2026"],
    ["Last changed by", "KMKai Moreno20 Nov 2026"],
  ]);
  expect(screen.getByRole("img", { name: "Kai Moreno" })).toHaveTextContent("KM");
});

test("a change by the same person still shows as Last changed by", () => {
  showHeader({ ...UNCHANGED, updated_at: "2026-11-04T09:00:00Z" });

  expect(facts().map(([label]) => label)).toEqual(["Stage", "Added by", "Last changed by"]);
});

test("a record with no one recorded says it was added before sign-in (U8)", () => {
  showHeader({ ...UNCHANGED, created_by: null, updated_by: null });

  expect(facts()[1]).toEqual(["Added by", "Added before sign-in"]);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

test("an old record changed after sign-in shows who changed it", () => {
  showHeader({
    created_by: null,
    updated_by: KAI,
    created_at: ADDED,
    updated_at: "2026-12-01T09:00:00Z",
  });

  expect(facts().slice(1)).toEqual([
    ["Added by", "Added before sign-in"],
    ["Last changed by", "KMKai Moreno1 Dec 2026"],
  ]);
});
