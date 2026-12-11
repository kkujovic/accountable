import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { timeAgo } from "../../lib/format";
import { ACTIVITY_STYLE, stageStyle } from "../../lib/stages";
import type { StageKey, TimelineEntry } from "../../lib/types";
import { useMeta } from "../../api/meta";
import { stageLabel } from "../../lib/stages";
import { TypeIcon } from "../timeline/ActivityEntry";

function StageDot({ stage }: { stage: StageKey }) {
  return <span className="mx-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: stageStyle(stage).color }} aria-hidden="true" />;
}

function RecordLink({ entry }: { entry: TimelineEntry }) {
  if (entry.deal_id) return <Link to={`/deals/${entry.deal_id}`} className="font-medium hover:text-ink hover:underline">{entry.deal_name}</Link>;
  if (entry.contact_id) return <Link to={`/contacts/${entry.contact_id}`} className="font-medium hover:text-ink hover:underline">{entry.contact_name}</Link>;
  return null;
}

/** The 10 latest activities and stage changes (H6), each with the record it's on and when. */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  const { data: meta } = useMeta();
  if (entries.length === 0) {
    return <p className="py-6 font-serif text-[19px] text-ink-muted italic">Nothing logged yet.</p>;
  }
  return (
    <ol aria-label="Recent activity">
      {entries.map((e) => (
        <li key={`${e.kind}-${e.id}`} className="grid grid-cols-[28px_1fr] gap-3 py-2" data-testid="recent-entry">
          {e.kind === "stage_change" ? (
            <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: ACTIVITY_STYLE.stage.tint, color: ACTIVITY_STYLE.stage.ink }} aria-hidden="true">
              <ArrowRight size={14} />
            </span>
          ) : (
            <TypeIcon type={e.type ?? "note"} size={28} />
          )}
          <div className="min-w-0">
            {e.kind === "stage_change" && e.from_stage && e.to_stage ? (
              <p className="leading-[1.35]">
                Moved from <StageDot stage={e.from_stage} />{stageLabel(meta, e.from_stage)} to <StageDot stage={e.to_stage} />{stageLabel(meta, e.to_stage)}
              </p>
            ) : (
              <p className="line-clamp-2 leading-[1.35]">{e.description}</p>
            )}
            <p className="mt-0.5 truncate text-[12px] text-ink-muted">
              <RecordLink entry={e} /> · <time dateTime={e.at}>{timeAgo(e.at)}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
