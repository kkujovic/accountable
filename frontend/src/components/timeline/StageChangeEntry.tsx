import { localTime } from "../../lib/format";
import { stageStyle } from "../../lib/stages";
import type { StageKey, TimelineEntry } from "../../lib/types";
import { FromOtherRecord } from "./ActivityEntry";

function Dot({ stage }: { stage: StageKey }) {
  return (
    <span
      className="inline-block h-2 w-2 rounded-full align-middle"
      style={{ background: stageStyle(stage).color }}
      aria-hidden="true"
    />
  );
}

/** A stage change: a smaller line with the two stage dots (Concern 10). */
export function StageChangeEntry({
  entry,
  label,
}: {
  entry: TimelineEntry;
  label: (s: StageKey) => string;
}) {
  const from = entry.from_stage!;
  const to = entry.to_stage!;
  return (
    <li className="flex items-center gap-3.5 py-2.5 pl-1">
      <span className="flex w-6 shrink-0 items-center justify-center gap-1" aria-hidden="true">
        <Dot stage={from} />
        <Dot stage={to} />
      </span>
      <p className="text-[13px] text-ink-muted">
        <span className="text-ink">
          Moved from {label(from)} to {label(to)}
        </span>
        {" · "}
        <time dateTime={entry.at}>{localTime(entry.at)}</time>
        {entry.from_other_record && (
          <>
            {" "}
            · <FromOtherRecord entry={entry} />
          </>
        )}
      </p>
    </li>
  );
}
