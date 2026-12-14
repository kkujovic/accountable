import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { organizationImpact, useDeleteOrganization, useOrganizations } from "../api/organizations";
import { keys } from "../api/keys";
import { OrganizationForm } from "../components/forms/OrganizationForm";
import { Figure, PageHeader } from "../components/layout/PageHeader";
import { RecordStatus } from "../components/layout/RecordHeader";
import { DataTable, type Column } from "../components/table/DataTable";
import { Button } from "../components/ui/Button";
import { ConfirmDeleteDialog, deleteWithToast } from "../components/ui/ConfirmDeleteDialog";
import { money, plural } from "../lib/format";
import { organizationImpactText } from "../lib/impact";
import type { OrganizationListItem } from "../lib/types";

const COLUMNS: Column<OrganizationListItem>[] = [
  {
    id: "name",
    header: "Name",
    value: (o) => o.name,
    searchable: true,
    cell: (o) => <span className="font-semibold">{o.name}</span>,
  },
  { id: "industry", header: "Industry", value: (o) => o.industry, searchable: true },
  {
    id: "website",
    header: "Website",
    value: (o) => o.website,
    searchable: true,
    cell: (o) => o.website && <span className="text-ink-muted">{o.website}</span>,
  },
  {
    id: "contacts",
    header: "Contacts",
    value: (o) => o.contact_count,
    numeric: true,
    width: "110px",
  },
  {
    id: "open_deals",
    header: "Open deals",
    value: (o) => o.open_deal_count,
    numeric: true,
    width: "120px",
  },
  {
    id: "open_value",
    header: "Open value",
    value: (o) => o.open_value_cents,
    numeric: true,
    width: "150px",
    cell: (o) => money(o.open_value_cents),
  },
];

export function OrganizationsPage() {
  const navigate = useNavigate();
  const { data, error } = useOrganizations();
  const del = useDeleteOrganization();
  const [form, setForm] = useState<{ organization?: OrganizationListItem } | null>(null);
  const [deleting, setDeleting] = useState<OrganizationListItem | null>(null);

  const openValue = useMemo(
    () => (data ?? []).reduce((sum, o) => sum + o.open_value_cents, 0),
    [data],
  );

  return (
    <>
      <PageHeader
        eyebrow={data ? plural(data.length, "organization") : "Organizations"}
        title="Organizations"
        summary={
          data && (
            <>
              The companies you sell to, with <Figure>{money(openValue, { usd: true })}</Figure> in
              open deals.
            </>
          )
        }
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setForm({})}>
            Add organization
          </Button>
        }
      />
      {data ? (
        <DataTable
          rows={data}
          columns={COLUMNS}
          rowId={(o) => o.id}
          noun="organizations"
          searchPlaceholder="Search organizations"
          rowLabel={(o) => o.name}
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={(o) => setForm({ organization: o })}
          onDelete={setDeleting}
          initialSort={[{ id: "name", desc: false }]}
          emptyMessage="No organizations yet. Add the first one."
        />
      ) : (
        <RecordStatus error={error} />
      )}
      <OrganizationForm
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        organization={form?.organization}
      />
      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        name={deleting?.name ?? ""}
        impactKey={keys.impact("organization", deleting?.id ?? 0)}
        loadImpact={deleting ? () => organizationImpact(deleting.id) : undefined}
        describe={(i) => organizationImpactText(deleting?.name ?? "", i)}
        onConfirm={() =>
          deleteWithToast(() => del.mutateAsync(deleting!.id), "Organization deleted")
        }
      />
    </>
  );
}
