import { Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { daysBetween, localTime, plainDate, shortDate, todayPlain } from "../../lib/format";
import { ACTIVITY_STYLE } from "../../lib/stages";
import type { ActivityType, TimelineEntry } from "../../lib/types";
import { IconButton } from "../ui/Button";
import { PersonBadge } from "../ui/PersonBadge";

export const ACTIVITY_ICON = { note: StickyNote, call: Phone, email: Mail } as const;
export const ACTIVITY_NOUN: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
};

export function TypeIcon({
  type,
  size = 32,
  square = false,
}: {
  type: ActivityType | "stage";
  size?: number;
  square?: boolean;
}) {
  const style = ACTIVITY_STYLE[type];
  const Icon = type === "stage" ? null : ACTIVITY_ICON[type];
  return (
    <span
      className={`grid shrink-0 place-items-center ${square ? "rounded-[9px]" : "rounded-full"}`}
      style={{ width: size, height: size, background: style.tint, color: style.ink }}
      aria-hidden="true"
    >
      {Icon && <Icon size={Math.round(size * 0.47)} />}
    </span>
  );
}

/** "on deal Tidewater renewal" for an activity shown on a contact's timeline from one of their deals. */
export function FromOtherRecord({ entry }: { entry: TimelineEntry }) {
  if (!entry.from_other_record) return null;
  if (entry.deal_id) {
    return (
      <>
        on deal{" "}
        <Link to={`/deals/${entry.deal_id}`} className="font-medium text-ink hover:underline">
          {entry.deal_name}
        </Link>
      </>
    );
  }
  if (entry.contact_id) {
    return (
      <>
        with{" "}
        <Link to={`/contacts/${entry.contact_id}`} className="font-medium text-ink hover:underline">
          {entry.contact_name}
        </Link>
      </>
    );
  }
  return null;
}

export function ActivityEntry({
  entry,
  onEdit,
  onDelete,
  onToggleDone,
}: {
  entry: TimelineEntry;
  onEdit: () => void;
  onDelete: () => void;
  /** Resolves to whether the change was saved. */
  onToggleDone: (done: boolean) => Promise<boolean>;
}) {
  const type = entry.type ?? "note";
  const noun = ACTIVITY_NOUN[type];
  return (
    <li className="group flex gap-3.5 py-3.5">
      <TypeIcon type={type} />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-relaxed whitespace-pre-line">{entry.description}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1 text-[12px] text-ink-muted">
          <span>
            {noun} · <time dateTime={entry.at}>{localTime(entry.at)}</time>
            {entry.from_other_record && (
              <>
                {" "}
                · <FromOtherRecord entry={entry} />
              </>
            )}
          </span>
          {entry.created_by && (
            <span className="ml-1">
              <PersonBadge person={entry.created_by} />
            </span>
          )}
        </p>
        {entry.follow_up_date && (
          <FollowUpPill
            date={entry.follow_up_date}
            done={entry.follow_up_done}
            onToggle={onToggleDone}
          />
        )}
      </div>
      <div className="flex shrink-0 items-start gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <IconButton
          label={`Edit ${noun.toLowerCase()} from ${localTime(entry.at)}`}
          onClick={onEdit}
        >
          <Pencil size={15} />
        </IconButton>
        <IconButton
          label={`Delete ${noun.toLowerCase()} from ${localTime(entry.at)}`}
          tone="danger"
          onClick={onDelete}
        >
          <Trash2 size={15} />
        </IconButton>
      </div>
    </li>
  );
}

function FollowUpPill({
  date,
  done: saved,
  onToggle,
}: {
  date: string;
  done: boolean;
  onToggle: (done: boolean) => Promise<boolean>;
}) {
  // The box ticks at once; if the save fails it goes back.
  const [done, setDone] = useState(saved);
  const [lastSaved, setLastSaved] = useState(saved);
  // A new saved value wins, adjusted during render so the box is never a frame behind.
  if (saved !== lastSaved) {
    setLastSaved(saved);
    setDone(saved);
  }
  async function toggle(next: boolean) {
    setDone(next);
    if (!(await onToggle(next))) setDone(!next);
  }
  const days = daysBetween(todayPlain(), date);
  const overdue = !done && days < 0;
  const today = !done && days === 0;
  const tone = done
    ? "bg-soft text-ink-muted"
    : overdue
      ? "bg-raspberry-tint text-raspberry-ink"
      : today
        ? "bg-marigold-tint text-marigold-ink"
        : "bg-cerulean-tint text-cerulean-ink";
  return (
    <label
      className={`mt-2 inline-flex h-7 cursor-pointer items-center gap-2 rounded-full pr-3 pl-2 text-[12px] font-semibold ${tone}`}
      title={plainDate(date)}
    >
      <input
        type="checkbox"
        checked={done}
        onChange={(e) => toggle(e.target.checked)}
        className="h-3.5 w-3.5 accent-sea-ink"
        aria-label={`Follow-up on ${plainDate(date)} done`}
      />
      <span className={done ? "line-through" : ""}>
        Follow up {shortDate(date)}
        {overdue && " · overdue"}
        {today && " · today"}
      </span>
    </label>
  );
}
