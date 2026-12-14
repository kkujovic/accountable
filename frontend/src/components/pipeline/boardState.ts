// Pure board logic, used for the optimistic move (P6). The server's
// services/pipeline.move_deal() does the same; backend/tests/move_cases.json holds the
// cases both sides are tested against.
import { expectedCents, fieldsAfterStageChange } from "../../lib/dealRules";
import type { Deal, Pipeline, PipelineColumn, Stage, StageKey, Totals } from "../../lib/types";

export interface Move {
  dealId: number;
  stage: StageKey;
  /** The place in the target column after the deal has left its old place. */
  index: number;
}

export function totalsOf(deals: Deal[]): Totals {
  return {
    count: deals.length,
    value_cents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expected_cents: deals.reduce((sum, d) => sum + d.expected_cents, 0),
  };
}

/** Board totals cover the open stages only (P5). */
export function boardTotals(columns: PipelineColumn[]): Totals {
  return totalsOf(columns.filter((c) => c.is_open).flatMap((c) => c.deals));
}

function withColumnTotals(column: PipelineColumn, deals: Deal[]): PipelineColumn {
  return { ...column, deals: deals.map((d, position) => ({ ...d, position })), ...totalsOf(deals) };
}

export function findDeal(
  board: Pipeline,
  dealId: number,
): { column: PipelineColumn; index: number } | null {
  for (const column of board.columns) {
    const index = column.deals.findIndex((d) => d.id === dealId);
    if (index >= 0) return { column, index };
  }
  return null;
}

export function applyMove(
  board: Pipeline,
  move: Move,
  context: { today: string; stages: Stage[] },
): Pipeline {
  const found = findDeal(board, move.dealId);
  if (!found) return board;
  const original = found.column.deals[found.index];

  let deal = original;
  if (move.stage !== original.stage) {
    const fields = fieldsAfterStageChange(original, move.stage, context.stages, context.today);
    const open = context.stages.find((s) => s.key === move.stage)?.is_open ?? true;
    deal = {
      ...original,
      ...fields,
      expected_cents: expectedCents(original.value_cents, fields.probability),
      is_late: open && fields.close_date < context.today,
      days_late: open && fields.close_date < context.today ? original.days_late : 0,
    };
  }

  const columns = board.columns.map((column) => {
    let deals = column.deals.filter((d) => d.id !== move.dealId);
    if (column.stage === move.stage) {
      const at = Math.max(0, Math.min(move.index, deals.length));
      deals = [...deals.slice(0, at), deal, ...deals.slice(at)];
    }
    const touched = column.stage === move.stage || column.stage === original.stage;
    return touched ? withColumnTotals(column, deals) : column;
  });
  return { columns, totals: boardTotals(columns) };
}
