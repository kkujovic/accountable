import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { dealImpact, useDeal, useDealTimeline, useDeleteDeal } from "../api/deals";
import { keys } from "../api/keys";
import { useMeta } from "../api/meta";
import { DealForm } from "../components/forms/DealForm";
import { RecordHeader, RecordStatus } from "../components/layout/RecordHeader";
import { isNotFound, LinkedCard, parseId, RecordColumns } from "../components/layout/RecordParts";
import { Timeline } from "../components/timeline/Timeline";
import { ConfirmDeleteDialog, deleteWithToast } from "../components/ui/ConfirmDeleteDialog";
import { LateBadge, StagePill, StatusPill } from "../components/ui/Pills";
import { money } from "../lib/format";
import { dealImpactText } from "../lib/impact";
import { stageLabel } from "../lib/stages";
import { CloseDate, NoOrganization } from "./DealsPage";
import { NotFoundPage } from "./NotFoundPage";

export function DealPage() {
  const id = parseId(useParams().id);
  if (id === null) return <NotFoundPage what="deal" />;
  return <DealView key={id} id={id} />;
}

function DealView({ id }: { id: number }) {
  const navigate = useNavigate();
  const { data: meta } = useMeta();
  const { data: deal, error } = useDeal(id);
  const { data: timeline } = useDealTimeline(id);
  const del = useDeleteDeal();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isNotFound(error)) return <NotFoundPage what="deal" />;
  if (!deal) return <RecordStatus error={error} />;
  const org = deal.organization;
  const contact = deal.main_contact;

  return (
    <>
      <RecordHeader
        back={{ to: "/deals", label: "Deals" }}
        eyebrow="Deal"
        title={deal.name}
        history={deal}
        badges={
          <>
            <StagePill stage={deal.stage} label={stageLabel(meta, deal.stage)} />
            {deal.is_late && <LateBadge days={deal.days_late} />}
          </>
        }
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
        facts={[
          { label: "Value", value: <span className="num">{money(deal.value_cents)}</span> },
          { label: "Probability", value: <span className="num">{deal.probability}%</span> },
          {
            label: "Expected revenue",
            value: <span className="num">{money(deal.expected_cents)}</span>,
          },
          { label: "Close date", value: <CloseDate deal={deal} badge={false} /> },
          {
            label: "Organization",
            value: org ? (
              <Link
                to={`/organizations/${org.id}`}
                className="font-medium text-cerulean-ink hover:underline"
              >
                {org.name}
              </Link>
            ) : (
              <NoOrganization />
            ),
          },
          {
            label: "Main contact",
            value: contact && (
              <Link
                to={`/contacts/${contact.id}`}
                className="font-medium text-cerulean-ink hover:underline"
              >
                {contact.full_name}
              </Link>
            ),
          },
        ]}
      >
        {deal.stage === "lost" && (
          <p className="mt-5 text-[13px] text-ink-muted">
            Lost reason:{" "}
            {deal.lost_reason ? (
              <span className="font-serif text-[19px] text-ink italic">{deal.lost_reason}</span>
            ) : (
              <span>none given. Edit the deal to add one.</span>
            )}
          </p>
        )}
      </RecordHeader>
      <RecordColumns
        left={
          <>
            <LinkedCard
              title="Organization"
              to={org ? `/organizations/${org.id}` : undefined}
              name={org?.name}
              lines={org ? [org.industry, org.website] : []}
              empty="No organization. Edit the deal to choose one."
            />
            <LinkedCard
              title="Main contact"
              to={contact ? `/contacts/${contact.id}` : undefined}
              name={contact?.full_name}
              lines={
                contact
                  ? [
                      contact.job_title,
                      contact.email,
                      <StatusPill key="s" status={contact.status} />,
                    ]
                  : []
              }
              empty="No main contact."
            />
          </>
        }
        right={<Timeline entries={timeline} target={{ deal_id: deal.id }} targetName={deal.name} />}
      />

      <DealForm open={editing} onOpenChange={setEditing} deal={deal} />
      <ConfirmDeleteDialog
        open={deleting}
        onOpenChange={setDeleting}
        name={deal.name}
        impactKey={keys.impact("deal", deal.id)}
        loadImpact={() => dealImpact(deal.id)}
        describe={(i) => dealImpactText(deal.name, i)}
        onConfirm={async () => {
          await deleteWithToast(() => del.mutateAsync(deal.id), "Deal deleted");
          navigate("/deals");
        }}
      />
    </>
  );
}
