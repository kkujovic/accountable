import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { contactImpact, useContactCounts, useContacts, useDeleteContact } from "../api/contacts";
import { keys } from "../api/keys";
import { ContactForm } from "../components/forms/ContactForm";
import { PageHeader } from "../components/layout/PageHeader";
import { RecordStatus } from "../components/layout/RecordHeader";
import { DataTable, type Column } from "../components/table/DataTable";
import { Button } from "../components/ui/Button";
import { ConfirmDeleteDialog, deleteWithToast } from "../components/ui/ConfirmDeleteDialog";
import { StatusPill } from "../components/ui/Pills";
import { SegmentedFilter } from "../components/ui/SegmentedFilter";
import { plural } from "../lib/format";
import { contactImpactText } from "../lib/impact";
import type { ContactListItem, ContactStatus } from "../lib/types";

type Filter = "all" | ContactStatus;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "lead", label: "Leads" },
  { key: "qualified", label: "Qualified" },
  { key: "customer", label: "Customers" },
];
const STATUS_ORDER: Record<ContactStatus, number> = { lead: 0, qualified: 1, customer: 2 };

function filterFromUrl(status: string | null): Filter {
  return status === "lead" || status === "qualified" || status === "customer" ? status : "all";
}

const COLUMNS: Column<ContactListItem>[] = [
  {
    id: "name",
    header: "Name",
    value: (c) => c.full_name,
    searchable: true,
    cell: (c) => <span className="font-semibold">{c.full_name}</span>,
  },
  {
    id: "organization",
    header: "Organization",
    value: (c) => c.organization_name,
    searchable: true,
    maxWidth: "160px",
  },
  {
    id: "job_title",
    header: "Job title",
    value: (c) => c.job_title,
    searchable: true,
    maxWidth: "180px",
  },
  {
    id: "email",
    header: "Email",
    value: (c) => c.email,
    searchable: true,
    cell: (c) => c.email && <span className="text-ink-muted">{c.email}</span>,
    maxWidth: "220px",
  },
  {
    id: "phone",
    header: "Phone",
    value: (c) => c.phone,
    searchable: true,
    cell: (c) => c.phone && <span className="font-mono text-[13px] text-ink-muted">{c.phone}</span>,
  },
  {
    id: "status",
    header: "Status",
    value: (c) => STATUS_ORDER[c.status],
    cell: (c) => <StatusPill status={c.status} />,
    width: "120px",
  },
];

export function ContactsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = filterFromUrl(params.get("status"));
  const { data, error } = useContacts();
  const { data: counts } = useContactCounts();
  const del = useDeleteContact();
  const [form, setForm] = useState<{ contact?: ContactListItem } | null>(null);
  const [deleting, setDeleting] = useState<ContactListItem | null>(null);

  const rows = useMemo(
    () => (data ?? []).filter((c) => filter === "all" || c.status === filter),
    [data, filter],
  );

  function choose(next: Filter) {
    setParams(next === "all" ? {} : { status: next }, { replace: true });
  }

  const noun =
    filter === "all" ? "contacts" : FILTERS.find((f) => f.key === filter)!.label.toLowerCase();

  return (
    <>
      <PageHeader
        eyebrow={counts ? plural(counts.all, "contact") : "Contacts"}
        title="Contacts"
        summary={
          counts && (
            <>
              The people you deal with: {plural(counts.customer, "customer")}, {counts.qualified}{" "}
              qualified, {plural(counts.lead, "lead")}.
            </>
          )
        }
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setForm({})}>
            Add contact
          </Button>
        }
      />
      {data ? (
        <DataTable
          rows={rows}
          columns={COLUMNS}
          rowId={(c) => c.id}
          noun={noun}
          searchPlaceholder="Search contacts"
          rowLabel={(c) => c.full_name}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={(c) => setForm({ contact: c })}
          onDelete={setDeleting}
          initialSort={[{ id: "name", desc: false }]}
          emptyMessage={
            filter === "all" ? "No contacts yet. Add the first one." : `No ${noun} right now.`
          }
          toolbar={
            <SegmentedFilter
              label="Status"
              value={filter}
              onChange={choose}
              segments={FILTERS.map((f) => ({ ...f, count: counts?.[f.key] }))}
            />
          }
        />
      ) : (
        <RecordStatus error={error} />
      )}
      <ContactForm
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        contact={form?.contact}
        defaults={{ status: filter === "all" ? "lead" : filter }}
      />
      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        name={deleting?.full_name ?? ""}
        impactKey={keys.impact("contact", deleting?.id ?? 0)}
        loadImpact={deleting ? () => contactImpact(deleting.id) : undefined}
        describe={(i) => contactImpactText(deleting?.full_name ?? "", i)}
        onConfirm={() => deleteWithToast(() => del.mutateAsync(deleting!.id), "Contact deleted")}
      />
    </>
  );
}
