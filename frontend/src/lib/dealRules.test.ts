import { expectedCents, fieldsAfterStageChange, type StageFields } from "./dealRules";
import type { Stage } from "./types";

const STAGES: Stage[] = [
  { key: "new", label: "New", order: 0, probability: 10, is_open: true },
  { key: "qualified", label: "Qualified", order: 1, probability: 25, is_open: true },
  { key: "proposal", label: "Proposal", order: 2, probability: 50, is_open: true },
  { key: "negotiation", label: "Negotiation", order: 3, probability: 75, is_open: true },
  { key: "won", label: "Won", order: 4, probability: 100, is_open: false },
  { key: "lost", label: "Lost", order: 5, probability: 0, is_open: false },
];
const TODAY = "2026-12-11";
const deal: StageFields = {
  stage: "proposal",
  probability: 60,
  close_date: "2027-01-20",
  lost_reason: null,
};

test("a stage change gives the new stage's probability, replacing a hand-set one (D8)", () => {
  expect(fieldsAfterStageChange(deal, "negotiation", STAGES, TODAY).probability).toBe(75);
  expect(fieldsAfterStageChange(deal, "new", STAGES, TODAY).probability).toBe(10);
});

test("no stage change keeps everything", () => {
  expect(fieldsAfterStageChange(deal, "proposal", STAGES, TODAY)).toEqual(deal);
});

test("Won is 100 and Lost is 0, with today's close date (D8, D9)", () => {
  expect(fieldsAfterStageChange(deal, "won", STAGES, TODAY)).toMatchObject({
    probability: 100,
    close_date: TODAY,
  });
  expect(fieldsAfterStageChange(deal, "lost", STAGES, TODAY)).toMatchObject({
    probability: 0,
    close_date: TODAY,
  });
});

test("reopening keeps the close date and clears the lost reason (Concern 6)", () => {
  const lost: StageFields = {
    stage: "lost",
    probability: 0,
    close_date: "2026-11-30",
    lost_reason: "Budget",
  };
  expect(fieldsAfterStageChange(lost, "qualified", STAGES, TODAY)).toEqual({
    stage: "qualified",
    probability: 25,
    close_date: "2026-11-30",
    lost_reason: null,
  });
});

test("expected revenue", () => {
  expect(expectedCents(12_500_000, 33)).toBe(4_125_000);
});
