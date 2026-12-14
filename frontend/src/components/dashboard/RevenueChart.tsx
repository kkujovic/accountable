import { useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money, moneyShort, monthName } from "../../lib/format";
import type { Month } from "../../lib/types";

const SEA = "var(--color-sea)";
const MUTED = "var(--color-ink-muted)";
const HEIGHT = 300;

interface Point {
  label: string;
  long: string;
  dollars: number;
  cents: number;
}

/** Up to 4 steps on a clean scale: $0, $50k, $100k, $150k, $200k and so on. */
export function niceTicks(maxDollars: number): number[] {
  const steps = [
    1_000, 2_000, 2_500, 5_000, 10_000, 20_000, 25_000, 50_000, 100_000, 200_000, 250_000, 500_000,
    1_000_000, 2_000_000, 2_500_000, 5_000_000,
  ];
  const step = steps.find((s) => s * 4 >= maxDollars) ?? steps[steps.length - 1];
  const top = Math.max(step, Math.ceil(maxDollars / step) * step);
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return ticks;
}

/** The pale band behind the hovered month. Recharts passes the cursor's points and the plot box. */
function HoverBand(props: {
  points?: { x: number }[];
  top?: number;
  height?: number;
  width?: number;
  count: number;
}) {
  const x = props.points?.[0]?.x;
  if (x === undefined || props.width === undefined) return null;
  const band = props.width / props.count;
  return (
    <rect
      x={x - band / 2 + 4}
      y={(props.top ?? 0) - 10}
      width={band - 8}
      height={(props.height ?? 0) + 10}
      rx={10}
      fill="var(--color-ink)"
      fillOpacity={0.045}
    />
  );
}

/**
 * Revenue won per month for the last 6 months (H2): a smooth Sea Green curve with the one
 * gradient on the page under it. Hovering a month shades it and shows a Midnight tooltip
 * above its dot; a table with the same figures is there for screen readers.
 */
export function RevenueChart({ months }: { months: Month[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const data: Point[] = months.map((m) => ({
    label: monthName(m.month),
    long: monthName(m.month, true),
    dollars: m.revenue_won_cents / 100,
    cents: m.revenue_won_cents,
  }));

  // The tooltip is drawn with the active dot, so it sits right above it, inside the chart.
  function ActiveDot(props: { cx?: number; cy?: number; payload?: Point }) {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined || !payload) return null;
    const text = `${money(payload.cents)} USD`;
    const boxWidth = Math.max(120, text.length * 9.5 + 28);
    const chartWidth = wrap.current?.clientWidth ?? 700;
    const left = Math.min(Math.max(cx - boxWidth / 2, 4), chartWidth - boxWidth - 4);
    return (
      <g>
        <circle cx={cx} cy={cy} r={7} fill={SEA} stroke="var(--color-panel)" strokeWidth={2} />
        <g transform={`translate(${left},${cy - 70})`} data-testid="revenue-tooltip">
          <rect width={boxWidth} height={54} rx={10} fill="var(--color-inverse)" />
          <text
            x={14}
            y={22}
            fontSize={11}
            fill="var(--color-on-inverse-muted)"
            fontFamily="Instrument Sans"
          >
            {payload.long}
          </text>
          <text
            x={14}
            y={42}
            fontSize={15}
            fontWeight={600}
            fill="var(--color-on-inverse)"
            fontFamily="JetBrains Mono"
          >
            {text}
          </text>
        </g>
      </g>
    );
  }

  const ticks = niceTicks(Math.max(...data.map((d) => d.dollars), 0));

  return (
    <div ref={wrap} data-testid="revenue-chart">
      <ResponsiveContainer width="100%" height={HEIGHT}>
        <AreaChart
          data={data}
          margin={{ top: 78, right: 14, bottom: 0, left: 0 }}
          onMouseMove={(state) =>
            setActive(state.activeTooltipIndex == null ? null : Number(state.activeTooltipIndex))
          }
          onMouseLeave={() => setActive(null)}
        >
          <defs>
            <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={SEA} stopOpacity={0.22} />
              <stop offset="1" stopColor={SEA} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-hairline)" strokeDasharray="2 4" />
          <ReferenceLine y={0} stroke="var(--color-hairline)" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval={0}
            padding={{ left: 30, right: 30 }}
            tick={({ x, y, payload, index }) => (
              <text
                x={x}
                y={Number(y) + 14}
                textAnchor="middle"
                fontSize={12}
                fontFamily="Instrument Sans"
                fill={index === active ? "var(--color-ink)" : MUTED}
                fontWeight={index === active ? 600 : 400}
              >
                {payload.value}
              </text>
            )}
          />
          <YAxis
            width={54}
            axisLine={false}
            tickLine={false}
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={(v: number) => (v === 0 ? "$0" : moneyShort(v * 100))}
            tick={{ fontSize: 11, fontFamily: "JetBrains Mono", fill: MUTED }}
          />
          <Tooltip
            content={() => null}
            cursor={<HoverBand count={data.length} />}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="dollars"
            name="Revenue won"
            stroke={SEA}
            strokeWidth={3}
            fill="url(#revenue-fill)"
            dot={{ r: 4.5, fill: "var(--color-panel)", stroke: SEA, strokeWidth: 3 }}
            activeDot={(p: object) => <ActiveDot {...p} />}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      <table className="sr-only">
        <caption>Revenue won by month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Revenue won</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.long}</th>
              <td>{money(d.cents, { usd: true })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
