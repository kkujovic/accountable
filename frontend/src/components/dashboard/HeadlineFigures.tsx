import { useSyncExternalStore, type ReactNode } from "react";
import { money, monthName, percent, plural } from "../../lib/format";
import type { Dashboard } from "../../lib/types";
import { Sparkline } from "./Sparkline";
import { StageBar } from "./StageBar";

const WIDE = "(min-width: 1400px)";
function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
  );
}

function Figure({
  label,
  value,
  usd,
  foot,
  chart,
  testId,
}: {
  label: string;
  value: string;
  usd?: boolean;
  foot: ReactNode;
  chart?: ReactNode;
  testId: string;
}) {
  return (
    <div className="min-w-0 px-[18px] py-4 min-[1400px]:px-[22px] [&+&]:shadow-[-1px_0_0_var(--color-hairline)]">
      <div className="text-[13px] font-medium text-ink-muted">{label}</div>
      <div
        className="mt-2 mb-1 truncate font-mono text-[28px] font-semibold tracking-[-0.03em]"
        data-testid={testId}
      >
        {value}
        {usd && <small className="ml-1 text-[12px] tracking-normal text-ink-muted">USD</small>}
      </div>
      <div className="flex min-h-[34px] items-end justify-between gap-2 text-[12px] text-ink-muted">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1 pb-0.5">{foot}</span>
        {chart}
      </div>
    </div>
  );
}

function Chip({ tone, children }: { tone: "good" | "bad" | "plain"; children: ReactNode }) {
  const tones = {
    good: "bg-sea-tint text-sea-ink",
    bad: "bg-raspberry-tint text-raspberry-ink",
    plain: "bg-soft text-ink-muted",
  };
  return (
    <span
      className={`rounded-full px-[7px] py-0.5 font-mono text-[11px] font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/** The four headline figures (H1). */
export function HeadlineFigures({ data }: { data: Dashboard }) {
  const h = data.headline;
  const trendWidth = useWide() ? 110 : 64;
  const lastMonth =
    data.months.length >= 2
      ? monthName(data.months[data.months.length - 2].month, true)
      : "last month";
  const change = h.change_vs_last_month_pct;
  const monthLabels = data.months.map((m) => monthName(m.month));
  const revenueTrend = `Revenue won by month: ${data.months.map((m, i) => `${monthLabels[i]} ${money(m.revenue_won_cents)}`).join(", ")}`;
  const winTrend = `Win rate by month: ${data.months.map((m, i) => `${monthLabels[i]} ${percent(m.win_rate_pct)}`).join(", ")}`;
  const open = data.pipeline.map((p) => ({ stage: p.stage, label: p.label, cents: p.value_cents }));
  const expected = data.pipeline.map((p) => ({
    stage: p.stage,
    label: p.label,
    cents: p.expected_cents,
  }));

  return (
    <section
      aria-label="Headline figures"
      className="col-span-12 grid grid-cols-4 rounded-[18px] bg-panel px-1 py-1.5"
    >
      <Figure
        testId="figure-revenue"
        label="Revenue won this month"
        value={money(h.revenue_won_this_month_cents)}
        usd
        foot={
          change === null ? (
            <>Nothing won in {lastMonth}</>
          ) : (
            <>
              <Chip tone={change > 0 ? "good" : change < 0 ? "bad" : "plain"}>
                {change > 0 ? "+" : change < 0 ? "−" : ""}
                {Math.abs(change)}%
              </Chip>{" "}
              vs {lastMonth}
            </>
          )
        }
        chart={
          <Sparkline
            values={data.months.map((m) => m.revenue_won_cents)}
            color="var(--color-sea)"
            label={revenueTrend}
            width={trendWidth}
          />
        }
      />
      <Figure
        testId="figure-open"
        label="Open pipeline"
        value={money(h.open_value_cents)}
        usd
        foot={
          <>
            {plural(h.open_deal_count, "deal")} · {h.late_deal_count} late
          </>
        }
        chart={<StageBar parts={open} label="Open pipeline by stage" width={trendWidth} />}
      />
      <Figure
        testId="figure-expected"
        label="Expected revenue"
        value={money(h.open_expected_cents)}
        usd
        foot="value × probability"
        chart={<StageBar parts={expected} label="Expected revenue by stage" width={trendWidth} />}
      />
      <Figure
        testId="figure-win-rate"
        label="Win rate"
        value={percent(h.win_rate_pct)}
        foot={
          h.won_count + h.lost_count === 0 ? (
            "No deals closed in 6 months"
          ) : (
            <>
              <Chip tone="good">{h.won_count} won</Chip> {h.lost_count} lost
            </>
          )
        }
        chart={
          <Sparkline
            values={data.months.map((m) => m.win_rate_pct)}
            color="var(--color-coral)"
            label={winTrend}
            width={trendWidth}
          />
        }
      />
    </section>
  );
}
