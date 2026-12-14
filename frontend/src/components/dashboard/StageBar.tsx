import { money } from "../../lib/format";
import { stageStyle } from "../../lib/stages";
import type { StageKey } from "../../lib/types";

/**
 * A thin bar split by stage, one part per open stage in its color with a 2px gap between
 * parts. It stands in for a trend line where the data keeps no monthly history.
 */
export function StageBar({
  parts,
  label,
  width = 110,
}: {
  parts: { stage: StageKey; label: string; cents: number }[];
  label: string;
  width?: number;
}) {
  const total = parts.reduce((a, p) => a + p.cents, 0);
  const shown = parts.filter((p) => p.cents > 0);
  const description = `${label}: ${shown.map((p) => `${p.label} ${money(p.cents)}`).join(", ")}`;
  return (
    <div
      role="img"
      aria-label={description}
      className="flex h-2 shrink-0 gap-[2px] self-center"
      style={{ width }}
    >
      {total > 0 &&
        shown.map((p) => (
          <span
            key={p.stage}
            className="h-full rounded-full"
            style={{
              flexGrow: p.cents,
              flexBasis: 0,
              background: stageStyle(p.stage).color,
              minWidth: 3,
            }}
            title={`${p.label}: ${money(p.cents, { usd: true })}`}
          />
        ))}
    </div>
  );
}
