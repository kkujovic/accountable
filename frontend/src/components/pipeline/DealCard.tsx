import { AlertCircle } from "lucide-react";
import { initials, lateLabel, money, moneyShort, shortDate } from "../../lib/format";
import { stageStyle } from "../../lib/stages";
import type { Deal } from "../../lib/types";

/** An open deal's card (P2), or a compact one for Won and Lost. */
export function DealCard({ deal }: { deal: Deal }) {
  return deal.stage === "won" || deal.stage === "lost" ? (
    <CompactCard deal={deal} />
  ) : (
    <OpenCard deal={deal} />
  );
}

function OpenCard({ deal }: { deal: Deal }) {
  const s = stageStyle(deal.stage);
  return (
    <div className="rounded-[14px] bg-panel p-3.5 text-left shadow-card">
      {deal.is_late && (
        <div className="mb-2.5 flex items-center gap-1.5 rounded-lg bg-raspberry-tint px-2 py-[5px] text-[12px] font-semibold text-raspberry-ink">
          <AlertCircle size={13} strokeWidth={2.5} aria-hidden="true" />
          {lateLabel(deal.days_late)}
        </div>
      )}
      <div className="leading-[1.3] font-semibold hyphens-auto [overflow-wrap:anywhere]">
        {deal.name}
      </div>
      <div className="mt-0.5 truncate text-[12px] text-ink-muted">
        {deal.organization_name ?? "No organization"}
      </div>
      <div className="mt-3 mb-2 flex items-baseline justify-between gap-2">
        <span className="font-mono text-[19px] font-semibold tracking-[-0.03em]">
          {money(deal.value_cents)}
        </span>
        <span className="font-mono text-[11px] font-semibold text-ink-muted">
          {deal.probability}%
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-md bg-soft" aria-hidden="true">
        <div
          className="h-full rounded-md"
          style={{ width: `${deal.probability}%`, background: s.color }}
        />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[12px] text-ink-muted">
        <span className="flex min-w-0 items-center gap-1.5">
          {deal.main_contact_name && (
            <>
              <span
                className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-soft text-[9.5px] font-semibold text-ink"
                aria-hidden="true"
              >
                {initials(deal.main_contact_name)}
              </span>
              <span className="truncate">{deal.main_contact_name}</span>
            </>
          )}
        </span>
        <span
          className={`shrink-0 font-mono text-[11.5px] ${deal.is_late ? "font-semibold text-raspberry-ink" : "font-medium"}`}
        >
          {shortDate(deal.close_date)}
        </span>
      </div>
    </div>
  );
}

function CompactCard({ deal }: { deal: Deal }) {
  return (
    <div className="rounded-[12px] bg-panel px-3 py-2.5 text-left shadow-card">
      <div className="flex justify-between gap-2">
        <b className="min-w-0 text-[13px] leading-[1.3] font-semibold hyphens-auto [overflow-wrap:anywhere]">
          {deal.name}
        </b>
        <span className="font-mono text-[12px] font-semibold whitespace-nowrap">
          {moneyShort(deal.value_cents)}
        </span>
      </div>
      <div className="mt-0.5 flex justify-between gap-2 text-[12px] text-ink-muted">
        <span className="min-w-0 truncate">{deal.organization_name ?? "No organization"}</span>
        <span className="font-mono text-[11px] whitespace-nowrap">
          {shortDate(deal.close_date)}
        </span>
      </div>
      {deal.stage === "lost" && deal.lost_reason && (
        <div className="mt-1.5 font-serif text-[15px] leading-snug text-ink-muted italic">
          “{deal.lost_reason}”
        </div>
      )}
    </div>
  );
}
