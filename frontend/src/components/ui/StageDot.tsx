import { stageStyle } from "../../lib/stages";
import type { StageKey } from "../../lib/types";

/** A small dot in a stage's color, beside its name. */
export function StageDot({ stage }: { stage: StageKey }) {
  return (
    <span
      className="mx-1 inline-block h-2 w-2 rounded-full align-middle"
      style={{ background: stageStyle(stage).color }}
      aria-hidden="true"
    />
  );
}
