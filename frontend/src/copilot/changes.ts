/**
 * Changes to CRM records (Z12 to Z18). drawCard reads the record afresh and says what would change,
 * and confirm saves only that. sendChange is the only thing in the Copilot that writes (Z21).
 */

import { format, isValid, parseISO } from "date-fns";

import { isOpen, STAGE_NAMES } from "../crm/deals";
import type {
  ActivityType,
  About,
  Activity,
  ContactDetail,
  DealDetail,
  Meta,
  OrganizationDetail,
  Stage,
  Status,
} from "../crm/queries";
import { api, ApiError } from "../lib/api";
import { formatDate, formatDateTime } from "../lib/dates";
import { money } from "../lib/money";
import { capitalize } from "../lib/words";
import type { Read } from "./queries";
import type { ChangeFields, ChangeName, ChangeRequest, RecordKind } from "./tools";

export type ChangeKind = RecordKind | "activity";

/** A value as a card shows it. `figure` is set for money, percentages and dates, and `stage` shows as its chip. */
export type Cell = { text: string; figure?: boolean; stage?: Stage };
/** Null is nothing: a blank field, or no value yet on a new record. */
export type Row = { label: string; now: Cell | null; after: Cell | null };

export type Card = {
  /** What was asked for, to draw the card again before saving. */
  request: ChangeRequest;
  title: string;
  kind: ChangeKind;
  /** The record's id, or null for a new one. */
  id: number | null;
  name: string;
  /** The record's page, or for an activity, the page it's on. None for a record that isn't there yet. */
  href: string | null;
  rows: Row[];
  /** What else the change sets off. */
  also: string[];
  /** Exactly what's sent. */
  body: Record<string, unknown>;
};

/** A card to show, or why there's none, for the model. */
export type Drawn = { card: Card } | { reason: string };

/** `now` is the time a new activity is logged at, unless another is asked for. */
export type DrawContext = { today: string; now: Date; read: Read };

export type Outcome =
  | { kind: "saved"; id: number }
  /** Someone changed it since. Nothing is saved, and this card asks again. */
  | { kind: "changed"; card: Card }
  /** Nothing was saved, and there's nothing left to confirm. */
  | { kind: "dropped"; message: string }
  | { kind: "refused"; message: string }
  /** The save may not have arrived, so the card keeps its buttons. */
  | { kind: "unsent"; message: string };

const PATHS: Record<ChangeKind, string> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
  activity: "activities",
};

/** Why a card can't be drawn, in words for the model. */
class NoCard extends Error {}

// Values

type Show = (value: unknown) => Cell;

const asText: Show = (value) => ({ text: String(value) });
const asWord: Show = (value) => ({ text: capitalize(String(value)) });
const asMoney: Show = (value) => ({ text: money(value as number), figure: true });
const asPercent: Show = (value) => ({ text: `${value as number}%`, figure: true });
const asStage: Show = (value) => ({ text: STAGE_NAMES[value as Stage], stage: value as Stage });
const asYesOrNo: Show = (value) => ({ text: value ? "Yes" : "No" });
const named = (name: string | null): Show => {
  return () => ({ text: name ?? "None" });
};

// What the model sends that isn't a date is shown as it is, and the backend refuses it.
const asDate: Show = (value) => {
  const text = String(value);
  return { text: isValid(parseISO(text)) ? formatDate(text) : text, figure: true };
};
const asTime: Show = (value) => {
  const text = String(value);
  return { text: isValid(parseISO(text)) ? formatDateTime(text) : text, figure: true };
};

/** As the backend saves text: without spaces at the ends, and nothing when that leaves it blank. */
function tidy(value: string | null | undefined) {
  return typeof value === "string" ? value.trim() || null : value;
}

/** As the backend saves a website: with https:// in front when it has no scheme. */
function website(value: string | null | undefined) {
  const address = tidy(value);
  return address && !/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(address) ? `https://${address}` : address;
}

/** A date and time with no zone is the person's own, as the form's box is. One that isn't a time is left alone. */
function instant(value: string) {
  // Converted by what checked it: new Date() can't read every form parseISO takes.
  const time = parseISO(value);
  return isValid(time) ? time.toISOString() : value;
}

/** The form's box only holds minutes, so a time in the same minute is the same time. */
function minute(time: string) {
  return isValid(parseISO(time)) ? format(parseISO(time), "yyyy-MM-dd HH:mm") : time;
}

// Rows

type Column = { key: string; label: string; now?: unknown; after: unknown; show: Show };

function cell(value: unknown, show: Show) {
  return value === null || value === undefined ? null : show(value);
}

/** A new record shows each field it will be given. */
function added(columns: Column[]) {
  const given = columns.filter((column) => column.after !== null && column.after !== undefined);
  return {
    rows: given.map(({ label, after, show }) => ({ label, now: null, after: cell(after, show) })),
    body: Object.fromEntries(given.map(({ key, after }) => [key, after])),
  };
}

/** An edit shows each field that will change. `shows` gives the cells where the value now has a name of its own. */
function edited(columns: (Column & { showNow?: Show })[]) {
  const changing = columns.filter((column) => column.after !== undefined && column.after !== column.now);
  return {
    rows: changing.map(({ label, now, after, show, showNow }) => ({
      label,
      now: cell(now, showNow ?? show),
      after: cell(after, show),
    })),
    body: Object.fromEntries(changing.map(({ key, after }) => [key, after])),
  };
}

type Draft = Omit<Card, "request" | "title">;

async function chosen<T extends { name: string }>(kind: RecordKind, id: number, read: Read): Promise<T> {
  try {
    return await read<T>(`/${PATHS[kind]}/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.kind === "missing") throw new NoCard(`There's no ${kind} with id ${id}.`);
    throw error;
  }
}

/** The record an edit is on. Its 404 is left as it is, so confirm can say it has gone. */
function current<T>(kind: ChangeKind, id: number, read: Read) {
  return read<T>(`/${PATHS[kind]}/${id}`);
}

function newRecord(kind: ChangeKind, name: string | null | undefined, columns: Column[]): Draft {
  return { kind, id: null, name: name ?? `New ${kind}`, href: null, also: [], ...added(columns) };
}

function existing(kind: RecordKind, id: number, name: string, changes: ReturnType<typeof edited>): Draft {
  return { kind, id, name, href: `/${PATHS[kind]}/${id}`, also: [], ...changes };
}

// Organizations

function organizationColumns(fields: ChangeFields["add_organization"], now?: OrganizationDetail) {
  return [
    { key: "name", label: "Name", now: now?.name, after: tidy(fields.name), show: asText },
    { key: "website", label: "Website", now: now?.website, after: website(fields.website), show: asText },
    { key: "industry", label: "Industry", now: now?.industry, after: tidy(fields.industry), show: asText },
    { key: "notes", label: "Notes", now: now?.notes, after: tidy(fields.notes), show: asText },
  ];
}

function addOrganization(fields: ChangeFields["add_organization"]) {
  return newRecord("organization", tidy(fields.name), organizationColumns(fields));
}

async function editOrganization({ id, ...fields }: ChangeFields["edit_organization"], { read }: DrawContext) {
  const now = await current<OrganizationDetail>("organization", id, read);
  return existing("organization", id, now.name, edited(organizationColumns(fields, now)));
}

// Contacts

async function contactColumns(fields: ChangeFields["add_contact"], read: Read, now?: ContactDetail) {
  const { organization_id } = fields;
  const organization =
    typeof organization_id === "number"
      ? await chosen<OrganizationDetail>("organization", organization_id, read)
      : null;
  return [
    { key: "name", label: "Name", now: now?.name, after: tidy(fields.name), show: asText },
    {
      key: "organization_id",
      label: "Organization",
      now: now?.organization_id,
      after: organization_id,
      show: named(organization?.name ?? null),
      showNow: named(now?.organization_name ?? null),
    },
    { key: "email", label: "Email", now: now?.email, after: tidy(fields.email), show: asText },
    { key: "phone", label: "Phone", now: now?.phone, after: tidy(fields.phone), show: asText },
    { key: "job_title", label: "Job title", now: now?.job_title, after: tidy(fields.job_title), show: asText },
    { key: "status", label: "Status", now: now?.status, after: fields.status, show: asWord },
  ];
}

async function addContact(fields: ChangeFields["add_contact"], { read }: DrawContext) {
  const columns = await contactColumns({ ...fields, status: fields.status ?? ("lead" satisfies Status) }, read);
  return newRecord("contact", tidy(fields.name), columns);
}

async function editContact({ id, ...fields }: ChangeFields["edit_contact"], { read }: DrawContext) {
  const now = await current<ContactDetail>("contact", id, read);
  return existing("contact", id, now.name, edited(await contactColumns(fields, read, now)));
}

// Deals

type DealValues = Omit<ChangeFields["edit_deal"], "id">;

/** The names behind the links asked for, and the main contact, who may become a customer. */
async function dealLinks({ organization_id, main_contact_id }: DealValues, read: Read) {
  const [organization, contact] = await Promise.all([
    typeof organization_id === "number" ? chosen<OrganizationDetail>("organization", organization_id, read) : undefined,
    typeof main_contact_id === "number" ? chosen<ContactDetail>("contact", main_contact_id, read) : undefined,
  ]);
  return { organization, contact };
}

async function usualProbability(stage: Stage, read: Read) {
  const meta = await read<Meta>("/meta");
  return meta.stages.find((each) => each.key === stage)!.probability;
}

function dealColumns(
  after: DealValues,
  links: Awaited<ReturnType<typeof dealLinks>>,
  now: Partial<DealDetail> = {},
): (Column & { showNow?: Show })[] {
  return [
    { key: "name", label: "Name", now: now.name, after: tidy(after.name), show: asText },
    {
      key: "organization_id",
      label: "Organization",
      now: now.organization_id,
      after: after.organization_id,
      show: named(links.organization?.name ?? null),
      showNow: named(now.organization_name ?? null),
    },
    {
      key: "main_contact_id",
      label: "Main contact",
      now: now.main_contact_id,
      after: after.main_contact_id,
      show: named(links.contact?.name ?? null),
      showNow: named(now.main_contact_name ?? null),
    },
    { key: "stage", label: "Stage", now: now.stage, after: after.stage, show: asStage },
    { key: "value", label: "Value", now: now.value, after: after.value, show: asMoney },
    { key: "probability", label: "Probability", now: now.probability, after: after.probability, show: asPercent },
    { key: "close_date", label: "Close date", now: now.close_date, after: after.close_date, show: asDate },
  ];
}

function becomesCustomer(contact: ContactDetail) {
  return contact.status === "customer" ? [] : [`${contact.name} becomes a customer.`];
}

/** What the deal form fills in: the stage, its usual probability, a closed deal's date and the contact's organization. */
async function addDeal(fields: ChangeFields["add_deal"], { today, read }: DrawContext) {
  const links = await dealLinks(fields, read);
  const stage = fields.stage ?? "new";
  const theirs = links.contact?.organization_id ?? undefined;
  const filled = {
    ...fields,
    stage,
    organization_id: fields.organization_id ?? theirs,
    probability: fields.probability ?? (await usualProbability(stage, read)),
    close_date: fields.close_date ?? (isOpen(stage) ? undefined : today),
  };
  if (fields.organization_id === undefined && theirs !== undefined) {
    links.organization = await chosen<OrganizationDetail>("organization", theirs, read);
  }
  const draft = newRecord("deal", tidy(fields.name), dealColumns(filled, links));
  const also = stage === "won" && links.contact ? becomesCustomer(links.contact) : [];
  return { ...draft, also };
}

/** What a move sets off, as the backend does it (S1): the usual probability, and on Won or Lost, today. */
async function afterMove(fields: DealValues, now: DealDetail, { today, read }: DrawContext): Promise<DealValues> {
  const stage = fields.stage;
  if (stage === undefined || stage === now.stage) return fields;
  return {
    ...fields,
    probability: fields.probability ?? (await usualProbability(stage, read)),
    close_date: fields.close_date ?? (isOpen(stage) ? now.close_date : today),
  };
}

/** Whoever will be the main contact of a deal that this change wins, or gives a new one once won. */
async function newCustomer(fields: DealValues, now: DealDetail, read: Read) {
  const stage = fields.stage ?? now.stage;
  const contactId = fields.main_contact_id === undefined ? now.main_contact_id : fields.main_contact_id;
  const reaches = stage !== now.stage || contactId !== now.main_contact_id;
  if (stage !== "won" || !reaches || contactId === null) return [];
  return becomesCustomer(await chosen<ContactDetail>("contact", contactId, read));
}

async function editDeal({ id, ...fields }: ChangeFields["edit_deal"], context: DrawContext) {
  const now = await current<DealDetail>("deal", id, context.read);
  const links = await dealLinks(fields, context.read);
  const { rows } = edited(dealColumns(await afterMove(fields, now, context), links, now));
  const moving = fields.stage !== undefined && fields.stage !== now.stage;
  // What was asked for, and no more, because the backend works out the rest of a move. A date or
  // probability asked for with a move is sent even when it's what the deal has, or the move replaces it.
  const asked = dealColumns(fields, links, now).filter(
    ({ key, after, now: had }) =>
      after !== undefined && (after !== had || (moving && (key === "probability" || key === "close_date"))),
  );
  const body = Object.fromEntries(asked.map(({ key, after }) => [key, after]));
  const draft = existing("deal", id, now.name, { rows, body });
  return { ...draft, also: rows.length > 0 ? await newCustomer(fields, now, context.read) : [] };
}

// Activities

type ActivityValues = Omit<ChangeFields["edit_activity"], "id">;

function activityColumns(after: ActivityValues, now?: Activity): Column[] {
  return [
    { key: "type", label: "Type", now: now?.type, after: after.type, show: asWord },
    { key: "occurred_at", label: "When", now: now?.occurred_at, after: after.occurred_at, show: asTime },
    { key: "description", label: "Description", now: now?.description, after: tidy(after.description), show: asText },
    {
      key: "follow_up_date",
      label: "Follow-up date",
      now: now?.follow_up_date,
      after: after.follow_up_date,
      show: asDate,
    },
    { key: "follow_up_done", label: "Done", now: now?.follow_up_done, after: after.follow_up_done, show: asYesOrNo },
  ];
}

function onPage({ kind, id }: About) {
  return `/${PATHS[kind]}/${id}`;
}

/** The deal or contact a new activity goes on. With both or neither named, the backend says which to choose. */
async function activityLink({ contact_id, deal_id }: ChangeFields["add_activity"], read: Read) {
  const links = await Promise.all(
    (
      [
        ["contact", contact_id],
        ["deal", deal_id],
      ] as const
    ).map(async ([kind, id]) => {
      if (id === undefined) return null;
      return { kind, id, name: (await chosen<{ name: string }>(kind, id, read)).name };
    }),
  );
  return links.filter((link) => link !== null);
}

async function addActivity(fields: ChangeFields["add_activity"], { now, read }: DrawContext): Promise<Draft> {
  const links = await activityLink(fields, read);
  const followUp = fields.follow_up_date ?? undefined;
  const filled = {
    type: fields.type ?? ("note" satisfies ActivityType),
    occurred_at: fields.occurred_at === undefined ? now.toISOString() : instant(fields.occurred_at),
    description: fields.description,
    follow_up_date: followUp,
    // Done means nothing without a follow-up, so the form sends it unticked.
    follow_up_done: followUp === undefined ? undefined : (fields.follow_up_done ?? false),
  };
  const { rows, body } = added(activityColumns(filled));
  const on = links.map((link) => ({ label: capitalize(link.kind), now: null, after: { text: link.name } }));
  return {
    kind: "activity",
    id: null,
    name: links[0]?.name ?? "New activity",
    href: links[0] ? onPage(links[0]) : null,
    rows: [...on, ...rows],
    also: [],
    body: { ...body, ...Object.fromEntries(links.map((link) => [`${link.kind}_id`, link.id])) },
  };
}

async function editActivity({ id, ...fields }: ChangeFields["edit_activity"], { read }: DrawContext): Promise<Draft> {
  const now = await current<Activity & { about: About }>("activity", id, read);
  const followUp = fields.follow_up_date === undefined ? now.follow_up_date : fields.follow_up_date;
  if (fields.follow_up_done && !followUp) {
    throw new NoCard("The activity has no follow-up date, so it can't be marked done.");
  }
  const asked = fields.occurred_at === undefined ? undefined : instant(fields.occurred_at);
  const after = {
    ...fields,
    occurred_at: asked !== undefined && minute(asked) === minute(now.occurred_at) ? now.occurred_at : asked,
    follow_up_done: fields.follow_up_date === null ? false : fields.follow_up_done,
  };
  const changes = edited(activityColumns(after, now));
  return { kind: "activity", id, name: now.about.name, href: onPage(now.about), also: [], ...changes };
}

// Cards

const DRAW: { [Name in ChangeName]: (fields: ChangeFields[Name], context: DrawContext) => Draft | Promise<Draft> } = {
  add_organization: addOrganization,
  edit_organization: editOrganization,
  add_contact: addContact,
  edit_contact: editContact,
  add_deal: addDeal,
  edit_deal: editDeal,
  add_activity: addActivity,
  edit_activity: editActivity,
};

export const CHANGE_NAMES = Object.keys(DRAW) as ChangeName[];

/** The card, or why there's none. A record that has gone throws api()'s 404. */
async function draw(request: ChangeRequest, context: DrawContext): Promise<Drawn> {
  const [verb, kind] = request.name.split("_") as ["add" | "edit", ChangeKind];
  const build = DRAW[request.name] as (fields: ChangeRequest["fields"], context: DrawContext) => Promise<Draft>;
  try {
    const draft = await build(request.fields, context);
    if (verb === "edit" && draft.rows.length === 0) {
      const which = kind === "activity" ? `The activity on ${draft.name}` : draft.name;
      return { reason: `${which} is already that way, so there's nothing to change.` };
    }
    return { card: { ...draft, request, title: `${capitalize(verb)} ${kind}` } };
  } catch (error) {
    if (error instanceof NoCard) return { reason: error.message };
    throw error;
  }
}

/** Reads the record afresh and draws what would change (Z14). A read that fails is told to the model. */
export async function drawCard(request: ChangeRequest, context: DrawContext): Promise<Drawn> {
  try {
    return await draw(request, context);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { reason: `The card couldn't be drawn. ${error.message}` };
  }
}

/** Writes what a confirmed card shows: a new organization, contact, deal or activity, or an edit of one. */
export function sendChange({ kind, id, body }: Card) {
  const path = `/${PATHS[kind]}`;
  if (id === null) return api<{ id: number }>(path, { method: "POST", body });
  return api<{ id: number }>(`${path}/${id}`, { method: "PATCH", body });
}

/** What a card shows of the record as it is, which is what mustn't have changed since. */
function seen({ rows, also }: Card) {
  return JSON.stringify([rows.map((row) => [row.label, row.now]), also]);
}

function refusal(error: ApiError) {
  return Object.values(error.fields).join(" ") || error.message;
}

/** Saves a card, unless what it shows has changed since it was drawn (Z18). */
export async function confirm(card: Card, context: DrawContext): Promise<Outcome> {
  try {
    const fresh = await draw(card.request, context);
    if ("reason" in fresh) return { kind: "dropped", message: fresh.reason };
    if (seen(fresh.card) !== seen(card)) return { kind: "changed", card: fresh.card };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.kind !== "missing") return { kind: "unsent", message: error.message };
    return { kind: "dropped", message: `This ${card.kind} no longer exists` };
  }
  try {
    const saved = await sendChange(card);
    return { kind: "saved", id: saved.id };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.kind !== "fields" && error.kind !== "missing") return { kind: "unsent", message: error.message };
    return { kind: "refused", message: refusal(error) };
  }
}
