import { money, moneyShort } from "../../lib/format";
import { stageStyle } from "../../lib/stages";
import type { StageFigure } from "../../lib/types";

const SIZE = 156; // the ring (radius 66 + half its 22px stroke) with 1px to spare, so the legend has the room
const R = 66;
const STROKE = 22;
const GAP = 2;

/**
 * The open pipeline (H4): a ring of open value by stage, expected revenue in the middle, and
 * a legend with each stage's value and expected revenue. The legend names every part, so the
 * ring never relies on color alone.
 */
export function PipelineRing({ stages }: { stages: StageFigure[] }) {
  const total = stages.reduce((a, s) => a + s.value_cents, 0);
  const expected = stages.reduce((a, s) => a + s.expected_cents, 0);
  const circumference = 2 * Math.PI * R;
  const shown = stages.filter((s) => s.value_cents > 0);
  const lengthOf = (s: StageFigure) => (s.value_cents / total) * circumference;
  const arcs = shown.map((s, i) => ({
    stage: s.stage,
    length: lengthOf(s),
    offset: shown.slice(0, i).reduce((a, before) => a + lengthOf(before), 0),
  }));
  const label = `Open pipeline by stage: ${stages.map((s) => `${s.label} ${money(s.value_cents)}`).join(", ")}. Expected revenue ${money(expected)}.`;

  return (
    <div className="@container" data-testid="pipeline-ring">
      <div className="grid justify-items-center gap-4 @[300px]:grid-cols-[156px_1fr] @[300px]:items-center @[300px]:justify-items-stretch">
        <svg width={SIZE} height={SIZE} role="img" aria-label={label}>
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="var(--color-soft)"
            strokeWidth={STROKE}
          />
          {arcs.map((a) => (
            <circle
              key={a.stage}
              data-stage={a.stage}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={stageStyle(a.stage).color}
              strokeWidth={STROKE}
              strokeDasharray={`${Math.max(0, a.length - (shown.length > 1 ? GAP : 0))} ${circumference}`}
              strokeDashoffset={-a.offset}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          ))}
          <text
            x={SIZE / 2}
            y={SIZE / 2 - 7}
            textAnchor="middle"
            fontSize={11}
            fill="var(--color-ink-muted)"
            fontFamily="Instrument Sans"
          >
            Expected
          </text>
          <text
            x={SIZE / 2}
            y={SIZE / 2 + 12}
            textAnchor="middle"
            fontSize={16}
            fontWeight={600}
            fill="var(--color-ink)"
            fontFamily="JetBrains Mono"
          >
            {moneyShort(expected, { oneDecimal: true })}
          </text>
        </svg>
        <ul
          className="grid w-full grid-cols-2 gap-x-5 gap-y-2.5 @[300px]:grid-cols-1"
          aria-label="Open pipeline by stage"
        >
          {stages.map((s) => (
            <li key={s.stage} className="grid grid-cols-[10px_1fr_auto] items-center gap-x-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: stageStyle(s.stage).color }}
                aria-hidden="true"
              />
              <span className="truncate">{s.label}</span>
              {/* Beside the name when there's room, under it otherwise. */}
              <b className="col-start-2 row-start-2 font-mono text-[13px] font-semibold @[300px]:col-start-3 @[300px]:row-start-1">
                {moneyShort(s.value_cents)}
              </b>
              <span className="col-start-2 col-end-4 row-start-3 font-mono text-[11px] font-medium text-ink-muted @[300px]:row-start-2">
                {moneyShort(s.expected_cents)} expected
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
