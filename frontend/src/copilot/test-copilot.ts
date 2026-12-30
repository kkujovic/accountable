// What the Copilot's tests share: the backend's records for a today of Thursday, Nov 5, 2026,
// whose week is Nov 2 to 8, and the model's replies.
import type { BillRow } from "../bills/queries";
import type {
  Activity,
  ContactDetail,
  ContactRow,
  Deal,
  DealDetail,
  OrganizationDetail,
  OrganizationRow,
  Stage,
} from "../crm/queries";
import { expectedRevenue } from "../crm/deals";
import type { InvoiceRow } from "../invoices/queries";
import { ApiError } from "../lib/api";
import type { ProductRow } from "../products/queries";
import type { QuoteRow } from "../quotes/queries";
import type { Call, Read, Reply } from "./queries";

export const TODAY = "2026-11-05";

/** A read that gives these records by path, and keeps the paths it was asked for. */
export function readFrom(records: Record<string, unknown>) {
  const paths: string[] = [];
  const read: Read = async <T>(path: string) => {
    paths.push(path);
    if (!(path in records)) throw new ApiError("missing", "That record no longer exists.");
    return structuredClone(records[path]) as T;
  };
  return { read, paths };
}

export function call(name: string, fields: object = {}, id = name): Call {
  return { id, name, arguments: JSON.stringify(fields) };
}

export function answer(text: string): Reply {
  return { text, calls: [] };
}

export function asks(...calls: Call[]): Reply {
  return { text: "", calls };
}

export function organization(id: number, name: string, values: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id,
    name,
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    last_activity: null,
    ...values,
  };
}

export function contact(id: number, name: string, values: Partial<ContactRow> = {}): ContactRow {
  return {
    id,
    name,
    email: null,
    phone: null,
    job_title: null,
    organization_id: 1,
    organization_name: "Harbor & Pine",
    status: "lead",
    last_activity: null,
    ...values,
  };
}

export function deal(id: number, name: string, stage: Stage, closeDate: string, values: Partial<Deal> = {}): Deal {
  const value = values.value ?? 1000 * id;
  const probability = values.probability ?? 40;
  return {
    id,
    name,
    organization_id: 1,
    organization_name: "Harbor & Pine",
    main_contact_id: 1,
    main_contact_name: "Dana Reyes",
    stage,
    value,
    probability,
    expected_revenue: expectedRevenue(value, probability),
    close_date: closeDate,
    position: 0,
    ...values,
  };
}

/** In the API's order, by stage's name and then place. Both ends of this week and this month, and what's just past them. */
export const DEALS: Deal[] = [
  deal(9, "Lost this week", "lost", "2026-11-04"),
  deal(2, "Northwind rollout", "negotiation", "2026-11-02", { organization_id: 2, organization_name: "Northwind" }),
  deal(7, "Next month", "new", "2026-12-01"),
  deal(5, "First of the month", "new", "2026-11-01"),
  deal(3, "Sunday order", "new", "2026-11-08"),
  deal(1, "Harbor renewal", "proposal", "2026-11-05", { value: 48000 }),
  deal(6, "Month end", "proposal", "2026-11-30"),
  deal(10, "October leftover", "qualified", "2026-10-31"),
  deal(4, "Next Monday", "qualified", "2026-11-09"),
  deal(8, "Won this week", "won", "2026-11-04"),
];

export function invoice(id: number, values: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id,
    number: `INV-000${id}`,
    issue_order: id,
    shows_as: "issued",
    deal: { id: 1, name: "Harbor renewal" },
    organization: { id: 1, name: "Harbor & Pine" },
    bill_to: "Harbor & Pine",
    issue_date: "2026-10-01",
    due_date: "2026-11-15",
    total_cents: 100_000,
    owed_cents: 100_000,
    quote_id: null,
    ...values,
  };
}

/** Newest first, as the API gives them. */
export const INVOICES: InvoiceRow[] = [
  invoice(4, {
    number: null,
    issue_order: null,
    shows_as: "draft",
    issue_date: null,
    due_date: null,
    owed_cents: 0,
  }),
  invoice(3, { shows_as: "overdue", issue_date: "2026-09-01", due_date: "2026-10-01", total_cents: 250_050 }),
  invoice(2, {
    shows_as: "overdue",
    issue_date: "2026-10-02",
    due_date: "2026-11-01",
    total_cents: 50_000,
    owed_cents: 20_000,
  }),
  invoice(1, { shows_as: "paid", issue_date: "2026-10-02", due_date: "2026-11-01", owed_cents: 0 }),
];

export function quote(id: number, values: Partial<QuoteRow> = {}): QuoteRow {
  return {
    id,
    number: `QT-000${id}`,
    status: "sent",
    deal_id: 1,
    deal_name: "Harbor renewal",
    deal_stage: "proposal",
    organization_id: 1,
    organization_name: "Harbor & Pine",
    quote_date: "2026-10-05",
    valid_until: "2026-11-05",
    subtotal_cents: 100_000,
    tax_cents: 8_000,
    total_cents: 108_000,
    ...values,
  };
}

export function bill(id: number, values: Partial<BillRow> = {}): BillRow {
  return {
    id,
    organization: { id: 3, name: "Cloudhost" },
    bill_number: `CH-${id}`,
    bill_date: "2026-10-01",
    due_date: "2026-11-05",
    amount_cents: 10_000,
    tax_cents: 0,
    total_cents: 10_000,
    category: "software",
    notes: null,
    paid_on: null,
    ...values,
  };
}

export function product(id: number, name: string, values: Partial<ProductRow> = {}): ProductRow {
  return { id, name, description: null, unit_price_cents: 4950, active: true, ...values };
}

const AUTHORSHIP = { created_at: "2026-10-01T09:00:00Z", created_by: null, updated_at: "", updated_by: null };

/** The records the changes are made to, each by the path it's read from, with the usual probabilities. */
export function crmRecords() {
  const harbor: OrganizationDetail = {
    ...AUTHORSHIP,
    id: 1,
    name: "Harbor & Pine",
    website: "https://harbor.example",
    industry: "Retail",
    notes: "Pays on time.",
    contacts: [],
    deals: [],
  };
  const northwind: OrganizationDetail = { ...harbor, id: 2, name: "Northwind", website: null, notes: null };
  const dana: ContactDetail = { ...AUTHORSHIP, ...contact(1, "Dana Reyes"), deals: [] };
  const sam: ContactDetail = {
    ...AUTHORSHIP,
    ...contact(2, "Sam Carter", { organization_id: 2, organization_name: "Northwind", status: "customer" }),
    deals: [],
  };
  const renewal: DealDetail = {
    ...AUTHORSHIP,
    ...deal(1, "Harbor renewal", "proposal", "2026-12-18", { value: 48000 }),
  };
  const won: DealDetail = {
    ...AUTHORSHIP,
    ...deal(2, "Signed order", "won", "2026-10-02", {
      probability: 100,
      main_contact_id: 2,
      main_contact_name: "Sam Carter",
    }),
  };
  const followUp: Activity & { about: object } = {
    id: 5,
    type: "call",
    contact_id: null,
    deal_id: 1,
    description: "Talked prices",
    occurred_at: "2026-11-01T15:30:42Z",
    follow_up_date: "2026-11-09",
    follow_up_done: false,
    about: { kind: "deal", id: 1, name: "Harbor renewal" },
  };
  const stages = [
    ["new", 5],
    ["qualified", 20],
    ["proposal", 40],
    ["negotiation", 70],
    ["won", 100],
    ["lost", 0],
  ].map(([key, probability]) => ({ key, probability }));
  return {
    "/meta": { stages },
    "/organizations/1": harbor,
    "/organizations/2": northwind,
    "/contacts/1": dana,
    "/contacts/2": sam,
    "/deals/1": renewal,
    "/deals/2": won,
    "/activities/5": followUp,
  };
}
