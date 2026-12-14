import { AlertCircle } from "lucide-react";
import { lateLabel } from "../../lib/format";
import { stageStyle, STATUS_STYLE } from "../../lib/stages";
import type { ContactStatus, StageKey } from "../../lib/types";

export function StagePill({ stage, label }: { stage: StageKey; label: string }) {
  const s = stageStyle(stage);
  return (
    <span
      className="inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold"
      style={{ background: s.tint, color: s.ink }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
      {label}
    </span>
  );
}

const STATUS_LABEL: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export function StatusPill({ status }: { status: ContactStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className="inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold"
      style={{ background: s.tint, color: s.ink }}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function LateBadge({ days, compact = false }: { days: number; compact?: boolean }) {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-raspberry-tint px-2 text-[12px] font-semibold whitespace-nowrap text-raspberry-ink">
      <AlertCircle size={13} strokeWidth={2.5} aria-hidden="true" />
      {compact ? `Late · ${days}d` : lateLabel(days)}
    </span>
  );
}
