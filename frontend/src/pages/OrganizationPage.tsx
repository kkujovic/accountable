import { ExternalLink, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { keys } from "../api/keys";
import { useMeta } from "../api/meta";
import { organizationImpact, useDeleteOrganization, useOrganization } from "../api/organizations";
import { ContactForm } from "../components/forms/ContactForm";
import { DealForm } from "../components/forms/DealForm";
import { OrganizationForm } from "../components/forms/OrganizationForm";
import { RecordHeader, RecordStatus } from "../components/layout/RecordHeader";
import { isNotFound, MiniTable, parseId } from "../components/layout/RecordParts";
import { Button } from "../components/ui/Button";
import { ConfirmDeleteDialog, deleteWithToast } from "../components/ui/ConfirmDeleteDialog";
import { Panel, PanelHeader } from "../components/ui/Panel";
import { StatusPill } from "../components/ui/Pills";
import { money } from "../lib/format";
import { organizationImpactText } from "../lib/impact";
import { CloseDate, DealStage } from "./DealsPage";
import { NotFoundPage } from "./NotFoundPage";

export function OrganizationPage() {
  const id = parseId(useParams().id);
  if (id === null) return <NotFoundPage what="organization" />;
  return <OrganizationView key={id} id={id} />;
}

function websiteHref(site: string): string {
  return /^https?:\/\//i.test(site) ? site : `https://${site}`;
}

function OrganizationView({ id }: { id: number }) {
  const navigate = useNavigate();
  const { data: meta } = useMeta();
  const { data: org, error } = useOrganization(id);
  const del = useDeleteOrganization();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState<"contact" | "deal" | null>(null);

  if (isNotFound(error)) return <NotFoundPage what="organization" />;
  if (!org) return <RecordStatus error={error} />;

  return (
    <>
      <RecordHeader
        back={{ to: "/organizations", label: "Organizations" }}
        eyebrow="Organization"
        title={org.name}
        history={org}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
        facts={[
          { label: "Industry", value: org.industry },
          {
            label: "Website",
            value: org.website && (
              <a
                href={websiteHref(org.website)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-cerulean-ink hover:underline"
              >
                {org.website}
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            ),
          },
          { label: "Contacts", value: <span className="num">{org.contact_count}</span> },
          { label: "Open deals", value: <span className="num">{org.open_deal_count}</span> },
          {
            label: "Open value",
            value: <span className="num">{money(org.open_value_cents)}</span>,
          },
        ]}
      >
        {org.notes && (
          <p className="mt-5 max-w-[760px] text-[14px] leading-relaxed whitespace-pre-line text-ink-muted">
            {org.notes}
          </p>
        )}
      </RecordHeader>

      <div className="grid grid-cols-2 items-start gap-[18px]">
        <Panel aria-label="Contacts">
          <PanelHeader
            title="Contacts"
            aside={org.contacts.length || undefined}
            action={
              <Button
                size="sm"
                variant="ghost"
                icon={<Plus size={15} />}
                onClick={() => setAdding("contact")}
              >
                Add contact
              </Button>
            }
          />
          <MiniTable
            rows={org.contacts}
            rowKey={(c) => c.id}
            empty="No contacts here yet."
            cells={[
              (c) => (
                <Link to={`/contacts/${c.id}`} className="font-semibold hover:underline">
                  {c.full_name}
                </Link>
              ),
              (c) => <span className="text-ink-muted">{c.job_title}</span>,
              (c) => <StatusPill status={c.status} />,
            ]}
          />
        </Panel>
        <Panel aria-label="Deals">
          <PanelHeader
            title="Deals"
            aside={org.deals.length || undefined}
            action={
              <Button
                size="sm"
                variant="ghost"
                icon={<Plus size={15} />}
                onClick={() => setAdding("deal")}
              >
                Add deal
              </Button>
            }
          />
          <MiniTable
            rows={org.deals}
            rowKey={(d) => d.id}
            empty="No deals here yet."
            cells={[
              (d) => (
                <Link to={`/deals/${d.id}`} className="font-semibold hover:underline">
                  {d.name}
                </Link>
              ),
              (d) => <DealStage deal={d} meta={meta} />,
              (d) => <span className="num">{money(d.value_cents)}</span>,
              (d) => <CloseDate deal={d} />,
            ]}
          />
        </Panel>
      </div>

      <OrganizationForm open={editing} onOpenChange={setEditing} organization={org} />
      <ContactForm
        open={adding === "contact"}
        onOpenChange={(o) => !o && setAdding(null)}
        defaults={{ organization_id: org.id }}
      />
      <DealForm
        open={adding === "deal"}
        onOpenChange={(o) => !o && setAdding(null)}
        defaults={{ organization_id: org.id }}
      />
      <ConfirmDeleteDialog
        open={deleting}
        onOpenChange={setDeleting}
        name={org.name}
        impactKey={keys.impact("organization", org.id)}
        loadImpact={() => organizationImpact(org.id)}
        describe={(i) => organizationImpactText(org.name, i)}
        onConfirm={async () => {
          await deleteWithToast(() => del.mutateAsync(org.id), "Organization deleted");
          navigate("/organizations");
        }}
      />
    </>
  );
}
