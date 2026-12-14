import { contactImpactText, dealImpactText, organizationImpactText } from "./impact";

test("organization delete names its contact and deal counts (G4, O4)", () => {
  expect(organizationImpactText("Acme Corp", { contacts: 4, deals: 3 })).toBe(
    "Acme Corp has 4 contacts and 3 deals. They will be kept, with no organization.",
  );
  expect(organizationImpactText("Acme Corp", { contacts: 1, deals: 0 })).toBe(
    "Acme Corp has 1 contact. It will be kept, with no organization.",
  );
  expect(organizationImpactText("Acme Corp", { contacts: 0, deals: 0 })).toBe(
    "Acme Corp has no contacts or deals. Nothing else changes.",
  );
});

test("contact delete says activities go and deals stay (C6)", () => {
  expect(contactImpactText("Maya Chen", { activities: 3, deals: 2 })).toBe(
    "3 activities logged on Maya Chen will be deleted. The 2 deals where Maya Chen is the main contact will be kept, with no main contact.",
  );
  expect(contactImpactText("Maya Chen", { activities: 1, deals: 0 })).toBe(
    "1 activity logged on Maya Chen will be deleted.",
  );
});

test("deal delete says its activities and stage changes go (D6)", () => {
  expect(dealImpactText("Renewal", { activities: 2, stage_changes: 1 })).toBe(
    "Renewal has 2 activities and 1 stage change. They will be deleted too.",
  );
  expect(dealImpactText("Renewal", { activities: 0, stage_changes: 0 })).toBe(
    "Renewal has no activities. Nothing else changes.",
  );
});
