import { Link } from "react-router";
import type { Summary } from "../../lib/types";

interface Line {
  label: string;
  to: string;
  value: (s: Summary) => number;
  alert: boolean;
}

// Follow-ups live on the dashboard's Follow-ups panel; late deals carry their banner on the board.
const LINES: Line[] = [
  {
    label: "Follow-ups overdue",
    to: "/#follow-ups",
    value: (s) => s.follow_ups_overdue,
    alert: true,
  },
  { label: "Due today", to: "/#follow-ups", value: (s) => s.follow_ups_due_today, alert: false },
  { label: "Late deals", to: "/pipeline", value: (s) => s.late_deals, alert: true },
];

export function TodayCard({ summary }: { summary: Summary | undefined }) {
  return (
    <section aria-label="Today" className="mt-auto rounded-2xl bg-panel p-4">
      <h3 className="mb-2.5 text-[13px] font-semibold">Today</h3>
      <ul>
        {LINES.map(({ label, to, value, alert }) => {
          const n = summary ? value(summary) : null;
          return (
            <li key={label}>
              <Link
                to={to}
                className="-mx-2 flex justify-between rounded-lg px-2 py-[5px] text-[13px] text-ink-muted hover:bg-soft hover:text-ink"
              >
                {label}
                <b
                  className={`font-mono text-[13px] font-semibold ${alert && n ? "text-raspberry-ink" : "text-ink"}`}
                >
                  {n ?? ""}
                </b>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
