import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { contactImpact, useContact, useContactTimeline, useDeleteContact } from "../api/contacts";
import { keys } from "../api/keys";
import { useMeta } from "../api/meta";
import { ContactForm } from "../components/forms/ContactForm";
import { RecordHeader, RecordStatus } from "../components/layout/RecordHeader";
import {
  isNotFound,
  LinkedCard,
  MiniTable,
  parseId,
  RecordColumns,
} from "../components/layout/RecordParts";
import { Timeline } from "../components/timeline/Timeline";
import { ConfirmDeleteDialog, deleteWithToast } from "../components/ui/ConfirmDeleteDialog";
import { Panel, PanelHeader } from "../components/ui/Panel";
import { StatusPill } from "../components/ui/Pills";
import { money } from "../lib/format";
import { contactImpactText } from "../lib/impact";
import { CloseDate, DealStage, NoOrganization } from "./DealsPage";
import { NotFoundPage } from "./NotFoundPage";

export function ContactPage() {
  const id = parseId(useParams().id);
  if (id === null) return <NotFoundPage what="contact" />;
  return <ContactView key={id} id={id} />;
}

function ContactView({ id }: { id: number }) {
  const navigate = useNavigate();
  const { data: meta } = useMeta();
  const { data: contact, error } = useContact(id);
  const { data: timeline } = useContactTimeline(id);
  const del = useDeleteContact();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isNotFound(error)) return <NotFoundPage what="contact" />;
  if (!contact) return <RecordStatus error={error} />;
  const org = contact.organization;

  return (
    <>
      <RecordHeader
        back={{ to: "/contacts", label: "Contacts" }}
        eyebrow="Contact"
        title={contact.full_name}
        history={contact}
        badges={<StatusPill status={contact.status} />}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
        facts={[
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
          { label: "Job title", value: contact.job_title },
          {
            label: "Email",
            value: contact.email && (
              <a href={`mailto:${contact.email}`} className="text-cerulean-ink hover:underline">
                {contact.email}
              </a>
            ),
          },
          {
            label: "Phone",
            value: contact.phone && <span className="font-mono text-[14px]">{contact.phone}</span>,
          },
        ]}
      />
      <RecordColumns
        left={
          <>
            <LinkedCard
              title="Organization"
              to={org ? `/organizations/${org.id}` : undefined}
              name={org?.name}
              lines={org ? [org.industry, org.website] : []}
              empty="No organization."
            />
            <Panel aria-label="Deals">
              <PanelHeader
                title="Deals"
                aside={contact.deals.length ? "as main contact" : undefined}
              />
              <MiniTable
                rows={contact.deals}
                rowKey={(d) => d.id}
                empty="Not the main contact on any deal."
                cells={[
                  (d) => (
                    <div className="py-2">
                      <Link to={`/deals/${d.id}`} className="font-semibold hover:underline">
                        {d.name}
                      </Link>
                      <div className="mt-1">
                        <CloseDate deal={d} />
                      </div>
                    </div>
                  ),
                  (d) => <DealStage deal={d} meta={meta} />,
                  (d) => <span className="num">{money(d.value_cents)}</span>,
                ]}
              />
            </Panel>
          </>
        }
        right={
          <Timeline
            entries={timeline}
            target={{ contact_id: contact.id }}
            targetName={contact.full_name}
          />
        }
      />

      <ContactForm open={editing} onOpenChange={setEditing} contact={contact} />
      <ConfirmDeleteDialog
        open={deleting}
        onOpenChange={setDeleting}
        name={contact.full_name}
        impactKey={keys.impact("contact", contact.id)}
        loadImpact={() => contactImpact(contact.id)}
        describe={(i) => contactImpactText(contact.full_name, i)}
        onConfirm={async () => {
          await deleteWithToast(() => del.mutateAsync(contact.id), "Contact deleted");
          navigate("/contacts");
        }}
      />
    </>
  );
}
