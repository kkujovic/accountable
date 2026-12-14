import * as Tooltip from "@radix-ui/react-tooltip";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMeta } from "../api/meta";
import { dealImpact, useDeals, useDeleteDeal } from "../api/deals";
import { keys } from "../api/keys";
import { DealForm } from "../components/forms/DealForm";
import { Figure, PageHeader } from "../components/layout/PageHeader";
import { RecordStatus } from "../components/layout/RecordHeader";
import { DataTable, type Column } from "../components/table/DataTable";
import { Button } from "../components/ui/Button";
import { ConfirmDeleteDialog, deleteWithToast } from "../components/ui/ConfirmDeleteDialog";
import { LateBadge, StagePill } from "../components/ui/Pills";
import { money, plainDate, plural } from "../lib/format";
import { dealImpactText } from "../lib/impact";
import { findStage, stageLabel } from "../lib/stages";
import type { Deal, Meta } from "../lib/types";

export function NoOrganization() {
  return <span className="text-ink-muted italic">No organization</span>;
}

/** The stage pill, with the lost reason in a tooltip (D11). */
export function DealStage({ deal, meta }: { deal: Deal; meta: Meta | undefined }) {
  const pill = <StagePill stage={deal.stage} label={stageLabel(meta, deal.stage)} />;
  if (deal.stage !== "lost" || !deal.lost_reason) return pill;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        aria-label={`Lost: ${deal.lost_reason}`}
        className="inline-flex rounded-full"
        onClick={(e) => e.stopPropagation()}
      >
        {pill}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          className="z-50 max-w-[280px] rounded-[12px] bg-inverse px-3.5 py-2.5 font-serif text-[16px] leading-snug text-on-inverse italic shadow-pop"
        >
          {deal.lost_reason}
          <Tooltip.Arrow className="fill-inverse" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function CloseDate({
  deal,
  badge = true,
}: {
  deal: Pick<Deal, "close_date" | "is_late" | "days_late">;
  badge?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`font-mono text-[13px] ${deal.is_late ? "font-semibold text-raspberry-ink" : ""}`}
      >
        {plainDate(deal.close_date)}
      </span>
      {badge && deal.is_late && <LateBadge days={deal.days_late} compact />}
    </span>
  );
}

function columns(meta: Meta | undefined): Column<Deal>[] {
  return [
    {
      id: "name",
      header: "Name",
      value: (d) => d.name,
      searchable: true,
      cell: (d) => <span className="font-semibold">{d.name}</span>,
      maxWidth: "120px",
    },
    {
      id: "organization",
      header: "Organization",
      value: (d) => d.organization_name,
      searchable: true,
      cell: (d) => d.organization_name ?? <NoOrganization />,
      maxWidth: "110px",
    },
    {
      id: "contact",
      header: "Main contact",
      value: (d) => d.main_contact_name,
      searchable: true,
      maxWidth: "90px",
    },
    {
      id: "stage",
      header: "Stage",
      value: (d) => findStage(meta, d.stage)?.order ?? 0,
      cell: (d) => <DealStage deal={d} meta={meta} />,
      width: "130px",
    },
    {
      id: "value",
      header: "Value",
      value: (d) => d.value_cents,
      numeric: true,
      cell: (d) => money(d.value_cents),
      width: "105px",
    },
    {
      id: "probability",
      header: "Probability",
      value: (d) => d.probability,
      numeric: true,
      cell: (d) => `${d.probability}%`,
      width: "100px",
    },
    {
      id: "expected",
      header: "Expected",
      value: (d) => d.expected_cents,
      numeric: true,
      cell: (d) => money(d.expected_cents),
      width: "105px",
    },
    {
      id: "close_date",
      header: "Close date",
      value: (d) => d.close_date,
      cell: (d) => <CloseDate deal={d} />,
      width: "165px",
    },
  ];
}

export function DealsPage() {
  const navigate = useNavigate();
  const { data: meta } = useMeta();
  const { data, error } = useDeals();
  const del = useDeleteDeal();
  const [form, setForm] = useState<{ deal?: Deal } | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const cols = useMemo(() => columns(meta), [meta]);

  const open = useMemo(
    () => (data ?? []).filter((d) => d.stage !== "won" && d.stage !== "lost"),
    [data],
  );
  const openValue = open.reduce((s, d) => s + d.value_cents, 0);
  const late = open.filter((d) => d.is_late).length;

  return (
    <>
      <PageHeader
        eyebrow={data ? `${plural(data.length, "deal")} · ${open.length} open` : "Deals"}
        title="Deals"
        summary={
          data && (
            <>
              <Figure>{money(openValue, { usd: true })}</Figure> in open deals
              {late ? <>, {late} of them late</> : null}.
            </>
          )
        }
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setForm({})}>
            Add deal
          </Button>
        }
      />
      {data ? (
        <DataTable
          rows={data}
          columns={cols}
          rowId={(d) => d.id}
          noun="deals"
          searchPlaceholder="Search deals"
          rowLabel={(d) => d.name}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={(d) => setForm({ deal: d })}
          onDelete={setDeleting}
          initialSort={[{ id: "close_date", desc: false }]}
          emptyMessage="No deals yet. Add the first one."
        />
      ) : (
        <RecordStatus error={error} />
      )}
      <DealForm open={form !== null} onOpenChange={(o) => !o && setForm(null)} deal={form?.deal} />
      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        name={deleting?.name ?? ""}
        impactKey={keys.impact("deal", deleting?.id ?? 0)}
        loadImpact={deleting ? () => dealImpact(deleting.id) : undefined}
        describe={(i) => dealImpactText(deleting?.name ?? "", i)}
        onConfirm={() => deleteWithToast(() => del.mutateAsync(deleting!.id), "Deal deleted")}
      />
    </>
  );
}
