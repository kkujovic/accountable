// Mirrors the server's D8 and D9 so the form (D13) and the board (P6) show what will be
// saved. The server decides; these only predict.
import type { Stage, StageKey } from "./types";

export interface StageFields {
  stage: StageKey;
  probability: number;
  close_date: string;
  lost_reason: string | null;
}

/** The fields a deal ends up with after moving from `current.stage` to `next`. */
export function fieldsAfterStageChange(
  current: StageFields,
  next: StageKey,
  stages: Stage[],
  today: string,
): StageFields {
  if (next === current.stage) return { ...current };
  const target = stages.find((s) => s.key === next);
  const probability = target ? target.probability : current.probability;
  const closed = target ? !target.is_open : next === "won" || next === "lost";
  return {
    stage: next,
    probability: next === "won" ? 100 : next === "lost" ? 0 : probability,
    close_date: closed ? today : current.close_date,
    lost_reason: next === "lost" ? current.lost_reason : null,
  };
}

export function expectedCents(valueCents: number, probability: number): number {
  return Math.round((valueCents * probability) / 100);
}
