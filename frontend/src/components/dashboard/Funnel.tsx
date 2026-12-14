import { money } from "../../lib/format";
import { stageStyle } from "../../lib/stages";
import type { FunnelStep } from "../../lib/types";

const FIRST = "polygon(0 0, calc(100% - 22px) 0, 100% 50%, calc(100% - 22px) 100%, 0 100%)";
const MIDDLE =
  "polygon(0 0, calc(100% - 22px) 0, 100% 50%, calc(100% - 22px) 100%, 0 100%, 22px 50%)";
const LAST = "polygon(0 0, 100% 0, 100% 100%, 0 100%, 22px 50%)";

/**
 * The sales funnel (H5, Concern 5): the value that reached each stage, New to Won, as arrow
 * steps in the stage colors, with the share kept from the step before under each.
 */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  return (
    <div data-testid="funnel">
      <ol className="flex" aria-label="Value reaching each stage">
        {steps.map((step, i) => {
          const s = stageStyle(step.stage);
          const first = i === 0;
          const last = i === steps.length - 1;
          return (
            <li
              key={step.stage}
              className={`flex h-[92px] min-w-0 flex-1 flex-col justify-center ${first ? "rounded-l-[12px] pr-7 pl-[22px]" : last ? "rounded-r-[12px] pr-5 pl-10" : "pr-7 pl-10"} ${last ? "" : "-mr-3.5"}`}
              style={{
                background: s.color,
                color: s.text,
                clipPath: first ? FIRST : last ? LAST : MIDDLE,
              }}
            >
              <span className="text-[14px] font-semibold">{step.label}</span>
              <span
                className="truncate font-mono text-[18px] font-semibold tracking-[-0.02em] min-[1400px]:text-[20px]"
                data-testid={`funnel-${step.stage}`}
              >
                {money(step.value_cents)}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-2.5 flex font-mono text-[11px] font-medium min-[1400px]:text-[12px] text-ink-muted">
        {steps.map((step, i) => (
          <div key={step.stage} className="min-w-0 flex-1 truncate px-1 text-center">
            {i === 0
              ? "everything that entered"
              : step.kept_pct === null
                ? "nothing to keep"
                : `← ${step.kept_pct}% kept from ${steps[i - 1].label}`}
          </div>
        ))}
      </div>
    </div>
  );
}
