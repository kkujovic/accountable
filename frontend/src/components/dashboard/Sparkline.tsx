/**
 * A small trend line for a headline figure: a 2px line and a dot on the latest value.
 * Gaps (months with no value) are skipped. The label says what it shows, for screen readers.
 */
export function Sparkline({
  values,
  color,
  label,
  width = 110,
  height = 34,
}: {
  values: (number | null)[];
  color: string;
  label: string;
  width?: number;
  height?: number;
}) {
  const points = values
    .map((v, i) => [i, v] as const)
    .filter((p): p is readonly [number, number] => p[1] !== null);
  if (points.length < 2) return null;
  const nums = points.map((p) => p[1]);
  const max = Math.max(...nums);
  const min = Math.min(...nums);
  const pad = 5;
  const x = (i: number) => pad + (i * (width - pad * 2)) / (values.length - 1);
  const y = (v: number) => height - pad - ((v - min) / (max - min || 1)) * (height - pad * 2);
  const path = points
    .map(([i, v], n) => `${n ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  const [lastI, lastV] = points[points.length - 1];
  return (
    <svg
      width={width}
      height={height}
      role="img"
      aria-label={label}
      className="shrink-0 overflow-visible"
    >
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(lastI)}
        cy={y(lastV)}
        r={4}
        fill={color}
        stroke="var(--color-panel)"
        strokeWidth={2}
      />
    </svg>
  );
}
