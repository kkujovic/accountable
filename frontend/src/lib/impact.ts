// What a delete does to linked records, in words (G4).
import type { ContactImpact, DealImpact, OrganizationImpact } from "./types";
import { plural } from "./format";

function list(parts: string[]): string {
  return parts.length <= 1
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export function organizationImpactText(name: string, i: OrganizationImpact | undefined): string {
  if (!i) return "";
  const parts = [
    i.contacts && plural(i.contacts, "contact"),
    i.deals && plural(i.deals, "deal"),
  ].filter(Boolean) as string[];
  if (parts.length === 0) return `${name} has no contacts or deals. Nothing else changes.`;
  const they = i.contacts + i.deals === 1 ? "It will be kept" : "They will be kept";
  return `${name} has ${list(parts)}. ${they}, with no organization.`;
}

export function contactImpactText(name: string, i: ContactImpact | undefined): string {
  if (!i) return "";
  const sentences: string[] = [];
  if (i.activities)
    sentences.push(
      `${plural(i.activities, "activity", "activities")} logged on ${name} will be deleted.`,
    );
  if (i.deals)
    sentences.push(
      `${i.deals === 1 ? "The deal" : `The ${i.deals} deals`} where ${name} is the main contact will be kept, with no main contact.`,
    );
  return sentences.length
    ? sentences.join(" ")
    : `${name} has no activities or deals. Nothing else changes.`;
}

export function dealImpactText(name: string, i: DealImpact | undefined): string {
  if (!i) return "";
  const parts = [
    i.activities && plural(i.activities, "activity", "activities"),
    i.stage_changes && plural(i.stage_changes, "stage change"),
  ].filter(Boolean) as string[];
  if (parts.length === 0) return `${name} has no activities. Nothing else changes.`;
  return `${name} has ${list(parts)}. ${i.activities + i.stage_changes === 1 ? "It" : "They"} will be deleted too.`;
}
