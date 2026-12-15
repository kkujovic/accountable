// Builders for the dashboard, sidebar and pipeline answers, shaped like the API's.
import type {
  Dashboard,
  Deal,
  Month,
  Pipeline,
  StageKey,
  Summary,
  TimelineEntry,
} from "../lib/types";
import { DEAL, META, ROWAN } from "./fixtures";

/** A time in December 2026 by the computer's own clock, as the API would send it. */
const localTime = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();

export const SUMMARY: Summary = {
  organizations: 15,
  contacts: 48,
  deals: 45,
  open_deals: 27,
  follow_ups_overdue: 5,
  follow_ups_due_today: 2,
  late_deals: 3,
};

export function makeDeal(overrides: Partial<Deal> = {}): Deal {
  const deal = { ...DEAL, ...overrides };
  return { ...deal, expected_cents: (deal.value_cents * deal.probability) / 100 };
}

/** A deal in a stage, with that stage's probability. */
export function stageDeal(
  id: number,
  name: string,
  stage: StageKey,
  dollars: number,
  overrides: Partial<Deal> = {},
): Deal {
  return makeDeal({
    id,
    name,
    stage,
    value_cents: dollars * 100,
    probability: META.stages.find((s) => s.key === stage)!.probability,
    main_contact_id: null,
    main_contact_name: null,
    ...overrides,
  });
}

const sum = (deals: Deal[], field: "value_cents" | "expected_cents") =>
  deals.reduce((total, deal) => total + deal[field], 0);

export function makePipeline(deals: Deal[]): Pipeline {
  const columns = META.stages.map((s) => {
    const inStage = deals
      .filter((d) => d.stage === s.key)
      .map((d, position) => ({ ...d, position }));
    return {
      stage: s.key,
      label: s.label,
      is_open: s.is_open,
      deals: inStage,
      count: inStage.length,
      value_cents: sum(inStage, "value_cents"),
      expected_cents: sum(inStage, "expected_cents"),
    };
  });
  const open = columns.filter((c) => c.is_open).flatMap((c) => c.deals);
  return {
    columns,
    totals: {
      count: open.length,
      value_cents: sum(open, "value_cents"),
      expected_cents: sum(open, "expected_cents"),
    },
  };
}

function month(key: string, dollars: number, won: number, lost: number): Month {
  const closed = won + lost;
  return {
    month: key,
    revenue_won_cents: dollars * 100,
    deals_won: won,
    deals_lost: lost,
    win_rate_pct: closed ? Math.round((won / closed) * 100) : null,
    is_current: key === "2026-12",
  };
}

export function makeEntry(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    kind: "activity",
    id: 1,
    at: localTime(14, 9),
    type: "call",
    description: "Talked through pricing",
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
    created_by: overrides.kind === "stage_change" ? null : ROWAN,
    updated_by: overrides.kind === "stage_change" ? null : ROWAN,
    ...overrides,
  };
}

const openStage = (stage: StageKey, label: string, dollars: number, expected: number) => ({
  stage,
  label,
  count: 1,
  value_cents: dollars * 100,
  expected_cents: expected * 100,
});

const step = (stage: StageKey, label: string, dollars: number, kept: number | null) => ({
  stage,
  label,
  count: 1,
  value_cents: dollars * 100,
  kept_pct: kept,
});

/** A dashboard as of Monday 14 December 2026. */
export function makeDashboard(overrides: Partial<Dashboard> = {}): Dashboard {
  return {
    today: "2026-12-14",
    headline: {
      revenue_won_this_month_cents: 6_000_000,
      deals_won_this_month: 2,
      revenue_won_last_month_cents: 4_000_000,
      change_vs_last_month_pct: 50,
      open_value_cents: 10_000_000,
      open_expected_cents: 4_225_000,
      open_deal_count: 4,
      late_deal_count: 1,
      win_rate_pct: 60,
      won_count: 6,
      lost_count: 4,
    },
    months: [
      month("2026-07", 20_000, 1, 1),
      month("2026-08", 35_000, 2, 0),
      month("2026-09", 0, 0, 0),
      month("2026-10", 90_000, 4, 2),
      month("2026-11", 40_000, 1, 1),
      month("2026-12", 60_000, 2, 0),
    ],
    pipeline: [
      openStage("new", "New", 10_000, 1_000),
      openStage("qualified", "Qualified", 20_000, 5_000),
      openStage("proposal", "Proposal", 30_000, 15_000),
      openStage("negotiation", "Negotiation", 40_000, 30_000),
    ],
    funnel: [
      step("new", "New", 500_000, null),
      step("qualified", "Qualified", 400_000, 80),
      step("proposal", "Proposal", 300_000, 75),
      step("negotiation", "Negotiation", 200_000, 67),
      step("won", "Won", 100_000, 50),
    ],
    funnel_won_pct: 20,
    recent_activity: [
      makeEntry({ id: 1, deal_id: 7, deal_name: "Store rollout" }),
      makeEntry({
        id: 2,
        type: "email",
        description: "Sent the brochure",
        at: localTime(12, 9),
        contact_id: 2,
        contact_name: "Ben Cole",
      }),
      makeEntry({
        id: 3,
        kind: "stage_change",
        type: null,
        description: null,
        at: localTime(11, 9),
        from_stage: "proposal",
        to_stage: "negotiation",
        deal_id: 8,
        deal_name: "Bank renewal",
        organization_name: "Zenith Bank",
      }),
    ],
    follow_ups: [
      {
        activity_id: 11,
        created_by: ROWAN,
        updated_by: ROWAN,
        type: "call",
        description: "Chase the signature",
        follow_up_date: "2026-12-09",
        days_from_today: -5,
        is_overdue: true,
        is_today: false,
        contact_id: null,
        contact_name: null,
        deal_id: 7,
        deal_name: "Store rollout",
      },
      {
        activity_id: 12,
        created_by: ROWAN,
        updated_by: ROWAN,
        type: "email",
        description: "Send the quote",
        follow_up_date: "2026-12-14",
        days_from_today: 0,
        is_overdue: false,
        is_today: true,
        contact_id: 2,
        contact_name: "Ben Cole",
        deal_id: null,
        deal_name: null,
      },
      {
        activity_id: 13,
        created_by: ROWAN,
        updated_by: ROWAN,
        type: "note",
        description: "Book a demo",
        follow_up_date: "2026-12-18",
        days_from_today: 4,
        is_overdue: false,
        is_today: false,
        contact_id: null,
        contact_name: null,
        deal_id: null,
        deal_name: null,
      },
    ],
    ...overrides,
  };
}
