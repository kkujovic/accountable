import { moneyShort, monthName, plural } from "../../lib/format";
import type { Month } from "../../lib/types";

/**
 * Deals won per month (H3): one Marigold bar per month with the count inside and the
 * revenue at the end of the row. The current month isn't over, so its bar is paler.
 */
export function DealsWonChart({ months }: { months: Month[] }) {
  const max = Math.max(1, ...months.map((m) => m.deals_won));
  const total = months.reduce((a, m) => a + m.deals_won, 0);
  const current = months.find((m) => m.is_current);
  const average = (total / Math.max(1, months.length)).toFixed(1).replace(/\.0$/, "");
  return (
    <div data-testid="deals-won-chart">
      <ul aria-label="Deals won by month">
        {months.map((m) => {
          const width = (m.deals_won / max) * 100;
          return (
            <li
              key={m.month}
              data-month={m.month}
              className="grid grid-cols-[40px_1fr_64px] items-center gap-3 py-[7px]"
              aria-label={`${monthName(m.month, true)}: ${plural(m.deals_won, "deal")} won, ${moneyShort(m.revenue_won_cents)}${m.is_current ? ", month to date" : ""}`}
            >
              <span className="font-medium text-ink-muted" aria-hidden="true">
                {monthName(m.month)}
              </span>
              <div className="flex h-[26px] items-center rounded-[8px] bg-soft" aria-hidden="true">
                {m.deals_won > 0 && (
                  <div
                    data-testid="won-bar"
                    className={`flex h-full min-w-8 items-center justify-end rounded-[8px] pr-2.5 font-mono text-[14px] font-semibold text-midnight ${m.is_current ? "bg-marigold-pale" : "bg-marigold"}`}
                    style={{ width: `${width}%` }}
                  >
                    {m.deals_won}
                  </div>
                )}
                {m.deals_won === 0 && (
                  <span className="pl-2.5 font-mono text-[14px] font-semibold text-ink-muted">
                    0
                  </span>
                )}
              </div>
              <span
                className="text-right font-mono text-[12px] font-medium text-ink-muted"
                aria-hidden="true"
              >
                {moneyShort(m.revenue_won_cents)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[12px] text-ink-muted">
        {plural(total, "deal")} won in {months.length} months, {average} a month on average.
        {current && ` ${monthName(current.month, true)} is month to date.`}
      </p>
    </div>
  );
}
