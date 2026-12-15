import moveCases from "../../../../backend/tests/move_cases.json";
import type { Deal, Pipeline, Stage, StageKey } from "../../lib/types";
import { applyMove, boardTotals } from "./boardState";

const STAGES: Stage[] = [
  { key: "new", label: "New", order: 0, probability: 10, is_open: true },
  { key: "qualified", label: "Qualified", order: 1, probability: 25, is_open: true },
  { key: "proposal", label: "Proposal", order: 2, probability: 50, is_open: true },
  { key: "negotiation", label: "Negotiation", order: 3, probability: 75, is_open: true },
  { key: "won", label: "Won", order: 4, probability: 100, is_open: false },
  { key: "lost", label: "Lost", order: 5, probability: 0, is_open: false },
];
const TODAY = "2026-12-11";
const context = { today: TODAY, stages: STAGES };

let nextId = 1;
function deal(name: string, stage: StageKey, value = 1000_00, extra: Partial<Deal> = {}): Deal {
  const probability = STAGES.find((s) => s.key === stage)!.probability;
  return {
    id: nextId++,
    name,
    stage,
    value_cents: value,
    probability,
    expected_cents: (value * probability) / 100,
    organization_id: 1,
    organization_name: "Org",
    main_contact_id: null,
    main_contact_name: null,
    close_date: "2027-01-31",
    lost_reason: null,
    position: 0,
    is_late: false,
    days_late: 0,
    created_at: "",
    updated_at: "",
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

function board(columns: Partial<Record<StageKey, Deal[]>>): Pipeline {
  const cols = STAGES.map((s) => {
    const deals = (columns[s.key] ?? []).map((d, position) => ({ ...d, position }));
    return {
      stage: s.key,
      label: s.label,
      is_open: s.is_open,
      deals,
      count: deals.length,
      value_cents: deals.reduce((a, d) => a + d.value_cents, 0),
      expected_cents: deals.reduce((a, d) => a + d.expected_cents, 0),
    };
  });
  return { columns: cols, totals: boardTotals(cols) };
}

describe("applyMove gives the same orders as the backend, case for case", () => {
  for (const c of moveCases.cases) {
    test(c.name, () => {
      const byName: Record<string, Deal> = {};
      const columns: Partial<Record<StageKey, Deal[]>> = {};
      for (const [stage, names] of Object.entries(c.before)) {
        columns[stage as StageKey] = (names as string[]).map(
          (n) => (byName[n] = deal(n, stage as StageKey)),
        );
      }
      const after = applyMove(
        board(columns),
        { dealId: byName[c.move.deal].id, stage: c.move.stage as StageKey, index: c.move.index },
        context,
      );
      for (const [stage, names] of Object.entries(c.after)) {
        const col = after.columns.find((x) => x.stage === stage)!;
        expect(col.deals.map((d) => d.name)).toEqual(names);
        expect(col.deals.map((d) => d.position)).toEqual(col.deals.map((_, i) => i));
      }
    });
  }
});

test("column and board totals follow the move, board totals over open stages only (P5, P6)", () => {
  const a = deal("A", "proposal", 100_000_00);
  const b = deal("B", "proposal", 20_000_00);
  const w = deal("W", "won", 5_000_00);
  const before = board({ proposal: [a, b], won: [w] });
  expect(before.totals).toEqual({ count: 2, value_cents: 120_000_00, expected_cents: 60_000_00 });

  const moved = applyMove(before, { dealId: a.id, stage: "negotiation", index: 0 }, context);
  const col = (k: StageKey) => moved.columns.find((c) => c.stage === k)!;
  expect(col("proposal")).toMatchObject({
    count: 1,
    value_cents: 20_000_00,
    expected_cents: 10_000_00,
  });
  expect(col("negotiation")).toMatchObject({
    count: 1,
    value_cents: 100_000_00,
    expected_cents: 75_000_00,
  });
  expect(moved.totals).toEqual({ count: 2, value_cents: 120_000_00, expected_cents: 85_000_00 });

  const won = applyMove(moved, { dealId: a.id, stage: "won", index: 0 }, context);
  expect(won.totals).toEqual({ count: 1, value_cents: 20_000_00, expected_cents: 10_000_00 });
  const wonCol = won.columns.find((c) => c.stage === "won")!;
  expect(wonCol.deals[0]).toMatchObject({
    name: "A",
    probability: 100,
    close_date: TODAY,
    is_late: false,
  });
  expect(wonCol).toMatchObject({ count: 2, value_cents: 105_000_00 });
});

test("a late deal moved to Won is no longer late", () => {
  const late = deal("L", "proposal", 1_00, {
    close_date: "2026-12-01",
    is_late: true,
    days_late: 10,
  });
  const after = applyMove(
    board({ proposal: [late] }),
    { dealId: late.id, stage: "won", index: 0 },
    context,
  );
  expect(after.columns.find((c) => c.stage === "won")!.deals[0]).toMatchObject({
    is_late: false,
    days_late: 0,
  });
});
