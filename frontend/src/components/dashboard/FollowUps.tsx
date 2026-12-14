import { Check } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useSaveActivity } from "../../api/activities";
import { calendarTile, dueLabel } from "../../lib/format";
import type { FollowUp } from "../../lib/types";

function Tile({ followUp }: { followUp: FollowUp }) {
  const { day, month } = calendarTile(followUp.follow_up_date);
  const tone = followUp.is_overdue
    ? "bg-raspberry-tint text-raspberry-ink"
    : followUp.is_today
      ? "bg-marigold-tint text-marigold-ink"
      : "bg-soft text-ink";
  return (
    <div
      className={`flex h-12 w-[46px] flex-col items-center justify-center rounded-[12px] leading-none ${tone}`}
      aria-hidden="true"
    >
      <b className="font-mono text-[17px] font-semibold">{day}</b>
      <span
        className={`mt-[3px] text-[10px] font-semibold tracking-[0.06em] uppercase ${followUp.is_overdue || followUp.is_today ? "" : "text-ink-muted"}`}
      >
        {month}
      </span>
    </div>
  );
}

function Record({ followUp }: { followUp: FollowUp }) {
  if (followUp.deal_id)
    return (
      <Link to={`/deals/${followUp.deal_id}`} className="truncate hover:text-ink hover:underline">
        {followUp.deal_name}
      </Link>
    );
  if (followUp.contact_id)
    return (
      <Link
        to={`/contacts/${followUp.contact_id}`}
        className="truncate hover:text-ink hover:underline"
      >
        {followUp.contact_name}
      </Link>
    );
  return null;
}

/**
 * Follow-ups due (H7): overdue ones and the next 7 days, soonest first. "Done" marks one
 * done and takes it off the list at once; if the save fails it comes back.
 */
export function FollowUps({ items }: { items: FollowUp[] }) {
  const save = useSaveActivity();
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const shown = items.filter((f) => !hidden.has(f.activity_id));

  async function done(f: FollowUp) {
    setHidden((h) => new Set(h).add(f.activity_id));
    try {
      await save.mutateAsync({ id: f.activity_id, input: { follow_up_done: true } });
      toast.success("Follow-up done");
    } catch (error) {
      setHidden((h) => {
        const next = new Set(h);
        next.delete(f.activity_id);
        return next;
      });
      toast.error(
        error instanceof Error ? `Not saved. ${error.message}` : "The follow-up wasn't saved",
      );
    }
  }

  if (shown.length === 0) {
    return (
      <p className="py-6 font-serif text-[19px] text-ink-muted italic">
        Nothing due in the next 7 days.
      </p>
    );
  }
  return (
    <ul aria-label="Follow-ups due">
      {shown.map((f) => (
        <li
          key={f.activity_id}
          className="grid grid-cols-[46px_1fr_auto] items-center gap-3 py-2"
          data-testid="follow-up"
        >
          <Tile followUp={f} />
          <div className="min-w-0">
            <div className="leading-[1.3] font-medium">{f.description}</div>
            <div className="mt-[3px] flex min-w-0 items-center gap-1.5 text-[12px] whitespace-nowrap text-ink-muted">
              <span className={f.is_overdue ? "font-semibold text-raspberry-ink" : ""}>
                {dueLabel(f.days_from_today)}
              </span>
              <span aria-hidden="true">·</span>
              <Record followUp={f} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => done(f)}
            aria-label={`Mark done: ${f.description}`}
            className="-mr-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold whitespace-nowrap text-sea-ink transition-colors hover:bg-sea-tint"
          >
            <Check size={13} strokeWidth={2.5} aria-hidden="true" />
            Done
          </button>
        </li>
      ))}
    </ul>
  );
}
