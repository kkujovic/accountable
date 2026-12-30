import { z } from "zod";

import shared from "../../../shared/copilot-tools.json";
import type { Category } from "../components/charts/categories";
import type { ActivityType, Stage, Status } from "../crm/queries";
import type { ShowsAs } from "../invoices/queries";
import type { ShownStatus } from "../quotes/status";
import type { Call } from "./queries";

export type RecordKind = "organization" | "contact" | "deal";

/** Each lookup's fields, as shared/copilot-tools.json allows them. */
export type LookupFields = {
  find_records: { text: string };
  list_organizations: { industry?: string };
  list_contacts: { status?: Status; organization_id?: number };
  list_deals: { stages?: Stage[]; organization_id?: number; close_from?: string; close_to?: string; late?: boolean };
  get_crm_record: { kind: RecordKind; id: number };
  get_sales_figures: Record<string, never>;
  list_products: { state?: "active" | "archived" };
  list_quotes: { status?: ShownStatus; deal_id?: number; organization_id?: number };
  list_invoices: {
    shows_as?: ShowsAs;
    deal_id?: number;
    organization_id?: number;
    due_from?: string;
    due_to?: string;
  };
  get_document: { kind: "quote" | "invoice"; id: number };
  list_bills: {
    status?: "unpaid" | "overdue" | "paid";
    supplier_id?: number;
    category?: Category;
    due_from?: string;
    due_to?: string;
  };
  get_money: Record<string, never>;
  get_cash_flow: { month?: string };
  get_profit_and_loss: { period?: "month" | "quarter" | "year"; on?: string };
  get_balance_sheet: { on?: string };
  get_aged_balances: { side: "customers" | "suppliers"; on?: string };
  list_journal_entries: { account?: string; from?: string; to?: string; text?: string };
};

type OrganizationFields = { name?: string; website?: string | null; industry?: string | null; notes?: string | null };
type ContactFields = {
  name?: string;
  organization_id?: number | null;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  status?: Status;
};
type DealFields = {
  name?: string;
  organization_id?: number | null;
  main_contact_id?: number | null;
  stage?: Stage;
  value?: number;
  probability?: number;
  close_date?: string;
};
type ActivityFields = {
  type?: ActivityType;
  description?: string | null;
  occurred_at?: string;
  follow_up_date?: string | null;
  follow_up_done?: boolean;
};

/** Each change's fields. In an edit, a field left out keeps its value and null clears it. */
export type ChangeFields = {
  add_organization: OrganizationFields;
  edit_organization: OrganizationFields & { id: number };
  add_contact: ContactFields;
  edit_contact: ContactFields & { id: number };
  add_deal: DealFields;
  edit_deal: DealFields & { id: number };
  add_activity: ActivityFields & { contact_id?: number; deal_id?: number };
  edit_activity: ActivityFields & { id: number };
};

export type LookupName = keyof LookupFields;
export type ChangeName = keyof ChangeFields;

export type LookupRequest = { [N in LookupName]: { name: N; fields: LookupFields[N] } }[LookupName];
export type ChangeRequest = { [N in ChangeName]: { name: N; fields: ChangeFields[N] } }[ChangeName];

/** A call from the model once checked: a lookup, a change, or what's wrong with it, to tell the model. */
export type Checked =
  { kind: "lookup"; request: LookupRequest } | { kind: "change"; request: ChangeRequest } | { problem: string };

export const TOOLS = shared.tools;

const checks = new Map(
  TOOLS.map((tool) => [tool.name, z.fromJSONSchema(tool.parameters as Parameters<typeof z.fromJSONSchema>[0])]),
);

function isChange(name: string) {
  return name.startsWith("add_") || name.startsWith("edit_");
}

/** The arguments as an object, or undefined if they aren't JSON. A model may send none for a tool with no fields. */
function parsed(text: string): unknown {
  if (text.trim() === "") return {};
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Only a tool in the shared list, with only the fields it has, gets any further (Z21). */
export function checkCall(call: Call): Checked {
  const check = checks.get(call.name);
  if (!check) {
    return {
      problem: `There's no tool called ${call.name}. You can look things up, and add or edit organizations, contacts, deals and activities. Nothing else can be changed or deleted.`,
    };
  }
  const result = check.safeParse(parsed(call.arguments));
  if (!result.success) return { problem: `Those fields aren't right. ${z.prettifyError(result.error)}` };
  const request = { name: call.name, fields: result.data };
  return isChange(call.name)
    ? { kind: "change", request: request as ChangeRequest }
    : { kind: "lookup", request: request as LookupRequest };
}
