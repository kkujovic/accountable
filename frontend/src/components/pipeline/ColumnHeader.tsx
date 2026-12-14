import { money } from "../../lib/format";
import { stageStyle } from "../../lib/stages";
import type { PipelineColumn } from "../../lib/types";

const ARROW =
  "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%, 18px 50%)";
const FIRST_ARROW = "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%)";

/** Arrow-shaped for the open stages, so they read as a flow; rounded for Won and Lost (P5). */
export function ColumnHeader({ column, first }: { column: PipelineColumn; first: boolean }) {
  const s = stageStyle(column.stage);
  const closed = !column.is_open;
  return (
    <div
      role="group"
      aria-label={`${column.label} column: ${column.count} deals, ${money(column.value_cents)}`}
      className={`flex h-[84px] flex-col justify-center pr-4 ${closed ? "rounded-[14px] pl-[18px]" : first ? "rounded-l-[14px] pl-[18px]" : "pl-[30px]"}`}
      style={{
        background: s.tint,
        color: s.ink,
        clipPath: closed ? undefined : first ? FIRST_ARROW : ARROW,
      }}
    >
      <div className="flex items-center gap-2 font-semibold">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: s.color }}
          aria-hidden="true"
        />
        <span className="truncate">{column.label}</span>
        <span
          className={`ml-auto font-mono text-[12px] ${closed ? "" : "mr-3.5"}`}
          data-testid={`count-${column.stage}`}
        >
          {column.count}
        </span>
      </div>
      <div
        className="mt-1.5 truncate font-mono text-[17px] font-semibold tracking-[-0.02em] text-ink"
        data-testid={`value-${column.stage}`}
      >
        {money(column.value_cents)}
      </div>
      <div
        className="truncate font-mono text-[11px] font-medium text-ink-muted"
        data-testid={`expected-${column.stage}`}
      >
        {closed ? "all time" : `${money(column.expected_cents)} expected`}
      </div>
    </div>
  );
}
