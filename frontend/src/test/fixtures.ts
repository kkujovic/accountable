// Small, fixed records for component tests, shaped like the API's answers.
import type {
  ContactListItem,
  Deal,
  Me,
  Meta,
  OrganizationListItem,
  Person,
  StatusCounts,
} from "../lib/types";

/** Two people on the team, as the API shows who added and changed records (U6). */
export const ROWAN: Person = { id: "team-rowan", name: "Rowan Achebe", initials: "RA" };
export const KAI: Person = { id: "team-kai", name: "Kai Moreno", initials: "KM" };

export const META: Meta = {
  stages: [
    { key: "new", label: "New", order: 0, probability: 10, is_open: true },
    { key: "qualified", label: "Qualified", order: 1, probability: 25, is_open: true },
    { key: "proposal", label: "Proposal", order: 2, probability: 50, is_open: true },
    { key: "negotiation", label: "Negotiation", order: 3, probability: 75, is_open: true },
    { key: "won", label: "Won", order: 4, probability: 100, is_open: false },
    { key: "lost", label: "Lost", order: 5, probability: 0, is_open: false },
  ],
  contact_statuses: [
    { key: "lead", label: "Lead" },
    { key: "qualified", label: "Qualified" },
    { key: "customer", label: "Customer" },
  ],
  activity_types: [
    { key: "note", label: "Note" },
    { key: "call", label: "Call" },
    { key: "email", label: "Email" },
  ],
};

const stamp = {
  created_at: "2026-11-01T10:00:00Z",
  updated_at: "2026-11-01T10:00:00Z",
  created_by: ROWAN,
  updated_by: ROWAN,
};

const org = (id: number, name: string, industry: string): OrganizationListItem => ({
  id,
  name,
  industry,
  website: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
  ...stamp,
});
export const ORGANIZATIONS: OrganizationListItem[] = [
  org(1, "Acme Corp", "Retail"),
  org(2, "Zenith Bank", "Banking"),
];

const contact = (
  id: number,
  first: string,
  last: string,
  organization: OrganizationListItem | null,
  status: ContactListItem["status"],
): ContactListItem => ({
  id,
  first_name: first,
  last_name: last,
  full_name: `${first} ${last}`,
  email: `${first.toLowerCase()}@example.com`,
  phone: null,
  job_title: null,
  organization_id: organization?.id ?? null,
  organization_name: organization?.name ?? null,
  status,
  ...stamp,
});
export const CONTACTS: ContactListItem[] = [
  contact(1, "Anna", "Berg", ORGANIZATIONS[1], "customer"),
  contact(2, "Ben", "Cole", ORGANIZATIONS[0], "lead"),
  contact(3, "Cara", "Diaz", null, "qualified"),
  contact(4, "Dan", "Evans", ORGANIZATIONS[0], "customer"),
  contact(5, "Eve", "Fox", ORGANIZATIONS[1], "lead"),
];
export const COUNTS: StatusCounts = { all: 5, lead: 2, qualified: 1, customer: 2 };

export const DEAL: Deal = {
  id: 7,
  name: "Store rollout",
  organization_id: 1,
  organization_name: "Acme Corp",
  main_contact_id: 2,
  main_contact_name: "Ben Cole",
  stage: "proposal",
  value_cents: 4_000_000,
  probability: 50,
  expected_cents: 2_000_000,
  close_date: "2099-02-15",
  lost_reason: null,
  position: 0,
  is_late: false,
  days_late: 0,
  ...stamp,
};

/** GET answers for the fake API. */
/** Riley Tester, signed in. */
export const ME: Me = {
  id: "7e57e000-0000-4000-8000-000000000001",
  name: "Riley Tester",
  initials: "RT",
  email: "riley@test.local",
};

export const GETS = {
  "/meta": META,
  "/me": ME,
  "/organizations": ORGANIZATIONS,
  "/contacts": CONTACTS,
  "/contacts/status-counts": COUNTS,
  "/deals": [DEAL],
};
