// Zod schemas for the forms (G5). Form values stay as the user typed them (strings), and
// each form turns them into the API's shape when it saves.
import { z } from "zod";

const optional = z.string().trim();
const required = (message: string) => z.string().trim().min(1, message);

const isEmail = (v: string) => v === "" || z.email().safeParse(v).success;

export const organizationSchema = z.object({
  name: required("Enter the organization's name"),
  website: optional,
  industry: optional,
  notes: optional,
});
export type OrganizationValues = z.infer<typeof organizationSchema>;

export const contactSchema = z.object({
  first_name: required("Enter a first name"),
  last_name: required("Enter a last name"),
  email: optional.refine(isEmail, "Enter an email address like name@example.com"),
  phone: optional,
  job_title: optional,
  organization_id: z.number().nullable(),
  status: z.enum(["lead", "qualified", "customer"]),
});
export type ContactValues = z.infer<typeof contactSchema>;

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;

export const dealSchema = z.object({
  name: required("Enter the deal's name"),
  organization_id: z.number().nullable().refine((v) => v !== null, "Choose an organization"),
  main_contact_id: z.number().nullable(),
  stage: z.enum(STAGES),
  value: required("Enter the deal's value").refine(
    (v) => /^\d+(\.\d{0,2})?$/.test(v.replace(/[$,\s]/g, "")),
    "Enter an amount of $0 or more, like 25000",
  ),
  probability: required("Enter a probability").refine(
    (v) => /^\d+$/.test(v) && Number(v) <= 100,
    "Enter a whole number from 0 to 100",
  ),
  close_date: required("Choose a close date"),
  lost_reason: z.string().trim().max(200, "Keep the reason to 200 characters or fewer"),
});
export type DealValues = z.input<typeof dealSchema>;
export type DealOutput = z.output<typeof dealSchema>;

/** "$25,000.50" → 2500050 cents. Only call on a value the schema accepted. */
export function dollarsToCents(value: string): number {
  return Math.round(Number(value.replace(/[$,\s]/g, "")) * 100);
}

/** Allowed clock drift for "not in the future", matching the server. */
export const FUTURE_GRACE_MS = 60_000;

export const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email", ""]).refine((v) => v !== "", "Choose a type"),
    description: required("Describe what happened"),
    occurred_at: required("Enter when it happened").refine(
      (v) => !Number.isNaN(new Date(v).getTime()),
      "Enter a date and time",
    ).refine(
      (v) => new Date(v).getTime() <= Date.now() + FUTURE_GRACE_MS,
      "This can't be in the future",
    ),
    follow_up_date: optional,
    follow_up_done: z.boolean(),
  });
export type ActivityValues = z.input<typeof activitySchema>;
export type ActivityOutput = z.output<typeof activitySchema>;

/** Text field to API value: blank becomes null. */
export function blankToNull(v: string): string | null {
  const t = v.trim();
  return t === "" ? null : t;
}
