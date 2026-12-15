// Types matching the API's responses (backend/accountable/models).

export type StageKey = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";

export interface Stage {
  key: StageKey;
  label: string;
  order: number;
  probability: number;
  is_open: boolean;
}

export interface Choice<K extends string = string> {
  key: K;
  label: string;
}

export interface Meta {
  stages: Stage[];
  contact_statuses: Choice<ContactStatus>[];
  activity_types: Choice<ActivityType>[];
}

/** Someone on the team, as records show them (U6). */
export interface Person {
  id: string;
  name: string;
  initials: string;
}

/** Who added a record and who last changed it; null on records from before sign-in (U7). */
export interface People {
  created_by: Person | null;
  updated_by: Person | null;
}

interface Stamped extends People {
  id: number;
  created_at: string;
  updated_at: string;
}

export interface Me extends Person {
  email: string;
}

export interface Organization extends Stamped {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export interface OrganizationListItem extends Organization {
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
}

export interface OrganizationDetail extends OrganizationListItem {
  contacts: ContactListItem[];
  deals: Deal[];
}

export interface Contact extends Stamped {
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
}

export interface ContactListItem extends Contact {
  organization_name: string | null;
}

export interface ContactDetail extends ContactListItem {
  organization: Organization | null;
  deals: Deal[];
}

export interface StatusCounts {
  all: number;
  lead: number;
  qualified: number;
  customer: number;
}

export interface Deal extends Stamped {
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  main_contact_name: string | null;
  stage: StageKey;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string;
  lost_reason: string | null;
  position: number;
  is_late: boolean;
  days_late: number;
}

export interface DealDetail extends Deal {
  organization: Organization | null;
  main_contact: Contact | null;
}

export interface Activity extends Stamped {
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
}

export interface TimelineEntry extends People {
  kind: "activity" | "stage_change";
  id: number;
  at: string;
  type: ActivityType | null;
  description: string | null;
  follow_up_date: string | null;
  follow_up_done: boolean;
  from_stage: StageKey | null;
  to_stage: StageKey | null;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_name: string | null;
  from_other_record: boolean;
}

export interface Totals {
  count: number;
  value_cents: number;
  expected_cents: number;
}

export interface PipelineColumn extends Totals {
  stage: StageKey;
  label: string;
  is_open: boolean;
  deals: Deal[];
}

export interface Pipeline {
  columns: PipelineColumn[];
  totals: Totals;
}

export interface Month {
  month: string;
  revenue_won_cents: number;
  deals_won: number;
  deals_lost: number;
  win_rate_pct: number | null;
  is_current: boolean;
}

export interface Headline {
  revenue_won_this_month_cents: number;
  deals_won_this_month: number;
  revenue_won_last_month_cents: number;
  change_vs_last_month_pct: number | null;
  open_value_cents: number;
  open_expected_cents: number;
  open_deal_count: number;
  late_deal_count: number;
  win_rate_pct: number | null;
  won_count: number;
  lost_count: number;
}

export interface StageFigure extends Totals {
  stage: StageKey;
  label: string;
}

export interface FunnelStep {
  stage: StageKey;
  label: string;
  count: number;
  value_cents: number;
  kept_pct: number | null;
}

export interface FollowUp extends People {
  activity_id: number;
  type: ActivityType;
  description: string;
  follow_up_date: string;
  days_from_today: number;
  is_overdue: boolean;
  is_today: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
}

export interface Dashboard {
  today: string;
  headline: Headline;
  months: Month[];
  pipeline: StageFigure[];
  funnel: FunnelStep[];
  funnel_won_pct: number | null;
  recent_activity: TimelineEntry[];
  follow_ups: FollowUp[];
}

export interface Summary {
  organizations: number;
  contacts: number;
  deals: number;
  open_deals: number;
  follow_ups_overdue: number;
  follow_ups_due_today: number;
  late_deals: number;
}

export interface OrganizationImpact {
  contacts: number;
  deals: number;
}
export interface ContactImpact {
  activities: number;
  deals: number;
}
export interface DealImpact {
  activities: number;
  stage_changes: number;
}

/** The top bar's search results, up to 5 in each group (F3, F4). */
export interface SearchResults {
  organizations: { id: number; name: string; industry: string | null }[];
  contacts: { id: number; name: string; organization_name: string | null }[];
  deals: { id: number; name: string; organization_name: string | null; stage: StageKey }[];
}
