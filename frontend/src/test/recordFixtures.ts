// Builders for single records and timeline entries, shaped like the API's answers.
import type {
  ContactDetail,
  Deal,
  DealDetail,
  OrganizationDetail,
  TimelineEntry,
} from "../lib/types";
import { CONTACTS, DEAL, ORGANIZATIONS, ROWAN } from "./fixtures";

export function buildDeal(overrides: Partial<Deal> = {}): Deal {
  return { ...DEAL, ...overrides };
}

export function buildOrganizationDetail(
  overrides: Partial<OrganizationDetail> = {},
): OrganizationDetail {
  return { ...ORGANIZATIONS[0], contacts: [], deals: [], ...overrides };
}

/** Ben Cole of Acme Corp, the main contact of `DEAL`. */
export function buildContactDetail(overrides: Partial<ContactDetail> = {}): ContactDetail {
  return { ...CONTACTS[1], organization: ORGANIZATIONS[0], deals: [], ...overrides };
}

export function buildDealDetail(overrides: Partial<DealDetail> = {}): DealDetail {
  return { ...DEAL, organization: ORGANIZATIONS[0], main_contact: CONTACTS[1], ...overrides };
}

const NO_ENTRY_FIELDS = {
  type: null,
  description: null,
  follow_up_date: null,
  follow_up_done: false,
  from_stage: null,
  to_stage: null,
  contact_id: null,
  contact_name: null,
  deal_id: null,
  deal_name: null,
  organization_name: null,
  from_other_record: false,
  created_by: null,
  updated_by: null,
};

export function buildActivityEntry(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    ...NO_ENTRY_FIELDS,
    kind: "activity",
    id: 31,
    at: "2026-11-02T09:30:00Z",
    type: "call",
    description: "Talked through pricing",
    created_by: ROWAN,
    updated_by: ROWAN,
    ...overrides,
  };
}

export function buildStageChangeEntry(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    ...NO_ENTRY_FIELDS,
    kind: "stage_change",
    id: 41,
    at: "2026-11-01T15:00:00Z",
    from_stage: "qualified",
    to_stage: "proposal",
    ...overrides,
  };
}
