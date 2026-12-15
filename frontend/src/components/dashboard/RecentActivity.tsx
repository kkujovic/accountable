import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { timeAgo } from "../../lib/format";
import { ACTIVITY_STYLE } from "../../lib/stages";
import type { TimelineEntry } from "../../lib/types";
import { useMeta } from "../../api/meta";
import { stageLabel } from "../../lib/stages";
import { TypeIcon } from "../timeline/ActivityEntry";
import { PersonBadge } from "../ui/PersonBadge";
import { StageDot } from "../ui/StageDot";

function RecordLink({ entry }: { entry: TimelineEntry }) {
  if (entry.deal_id)
    return (
      <Link to={`/deals/${entry.deal_id}`} className="font-medium hover:text-ink hover:underline">
        {entry.deal_name}
      </Link>
    );
  if (entry.contact_id)
    return (
      <Link
        to={`/contacts/${entry.contact_id}`}
        className="font-medium hover:text-ink hover:underline"
      >
        {entry.contact_name}
      </Link>
    );
  return null;
}

/**
 * The 10 latest activities and stage changes (H6), each linked to its record, as in mockup C.
 * An activity says what was done, with its record and when under it. A stage change reads
 * "Moved from ● Negotiation to ● Won" (D12), with the deal linked, its organization and when under it.
 */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  const { data: meta } = useMeta();
  if (entries.length === 0) {
    return <p className="py-6 font-serif text-[19px] text-ink-muted italic">Nothing logged yet.</p>;
  }
  return (
    <ol aria-label="Recent activity">
      {entries.map((e) => (
        <li
          key={`${e.kind}-${e.id}`}
          className="grid grid-cols-[28px_1fr] gap-3 py-2"
          data-testid="recent-entry"
        >
          {e.kind === "stage_change" ? (
            <span
              className="grid h-7 w-7 place-items-center rounded-[9px]"
              style={{ background: ACTIVITY_STYLE.stage.tint, color: ACTIVITY_STYLE.stage.ink }}
              aria-hidden="true"
            >
              <ArrowRight size={14} />
            </span>
          ) : (
            <TypeIcon type={e.type ?? "note"} size={28} square />
          )}
          <div className="min-w-0">
            {e.kind === "stage_change" && e.from_stage && e.to_stage ? (
              <>
                <p className="leading-[1.35]">
                  Moved from <StageDot stage={e.from_stage} />
                  {stageLabel(meta, e.from_stage)}
                  {" to "}
                  <StageDot stage={e.to_stage} />
                  {stageLabel(meta, e.to_stage)}
                </p>
                <p className="mt-0.5 truncate text-[12px] text-ink-muted">
                  <RecordLink entry={e} />
                  {e.organization_name && <> · {e.organization_name}</>} ·{" "}
                  <time dateTime={e.at}>{timeAgo(e.at)}</time>
                </p>
              </>
            ) : (
              <>
                <p className="line-clamp-2 leading-[1.35]">{e.description}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-muted">
                  <span className="min-w-0 truncate">
                    <RecordLink entry={e} /> · <time dateTime={e.at}>{timeAgo(e.at)}</time>
                  </span>
                  {e.created_by && <PersonBadge person={e.created_by} />}
                </p>
              </>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
