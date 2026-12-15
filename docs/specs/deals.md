# Spec: Deals

The potential sales, their stages and the stage rules. Part of [the spec](../spec.md).

## Decisions

Concern 6. **Reopening a won or lost deal.** The deal takes the new stage's probability, as with any move. Its close date stays as it was. A lost reason is cleared. A contact who became a customer stays a customer.

Concern 8. **The lost reason comes after the move.** A move to Lost happens as soon as the card is dropped (or the edit is saved). A dialog then offers "Save reason" and "Skip". Closing it is the same as Skip. The reason can be added or changed later by editing the deal.

Concern 9. **Probability on closed deals.** Won is always 100% and Lost always 0%. The probability can only be edited on open deals.

Concern 10. **Stage changes are not activities.** The app records them in a table of their own. They can't be edited or deleted, except with their deal.

Concern 14. **Creating a deal at Won or Lost.** The deal form allows any stage, and the Won and Lost rules apply on creation too.

## Requirements

- **D1** Fields: name (required), organization (required), main contact (optional, chosen from all contacts, with the organization's contacts listed first), stage (required), value (required, $0 or more), probability (0–100%), close date (required), lost reason (only for Lost, optional, up to 200 characters). A new deal in the form starts at New, with a close date 30 days ahead. The form shows the expected revenue (value × probability) as it's typed.
- **D2** The table shows name, organization, main contact, stage, value, probability, expected revenue and close date, soonest close date first. Search covers name, organization name and contact name.
- **D3** A deal with no organization (after its organization was deleted) shows "No organization" in the table and on its page. It must be given one the next time it's edited.
- **D4** A deal is **late** when it's open (not Won or Lost) and its close date is before today. A late deal shows a Raspberry "Late" badge with the number of days wherever it's listed, on its page and on its pipeline card, and its close date is in Raspberry.
- **D5** The deal page shows its value, probability, expected revenue, close date, organization and main contact, the lost reason if it's Lost, who added it and who last changed it (U8), and its timeline (its activities and stage changes, newest first).
- **D6** Deleting a deal deletes the activities and stage changes on it.
- **D7** Stage probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **D8** When a deal's stage changes, its probability becomes the new stage's. A probability set by hand on an open deal is kept until the stage changes. Won is always 100% and Lost always 0%.
- **D9** When a deal's stage becomes Won or Lost, by any route, its close date becomes today.
- **D10** When a deal's stage becomes Won, its main contact's status becomes customer.
- **D11** When a deal's stage becomes Lost, the app asks for an optional reason (Concern 8). The reason is shown on the deal page, on its card and in a tooltip in the table. It's cleared when the deal leaves Lost, and the server refuses a reason on a deal that isn't Lost.
- **D12** Every change of stage records a stage change ("Moved from Proposal to Negotiation") with the time it happened.
- **D13** In the form, changing the stage updates the probability (and the close date for Won and Lost) on screen at once, so the user sees what will be saved. Going back to the stage the deal started at restores what it had. The server applies the same rules, so they hold for any client.

## Data model

**deals**

| Column | Type | Notes |
| --- | --- | --- |
| name | text | required |
| organization_id | int → organizations | nullable in the database (`ON DELETE SET NULL`), required by the API on create and update |
| main_contact_id | int → contacts | nullable, `ON DELETE SET NULL` |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` (check constraint) |
| value_cents | integer | ≥ 0 |
| probability | integer | 0–100 |
| close_date | date | expected close for open deals, actual for closed |
| lost_reason | text | nullable, up to 200 characters |
| position | integer | order within its stage column, 0 at the top, with no gaps |
| created_by, updated_by | text → users | see [accounts](accounts.md). A move on the board sets `updated_by` on the moved deal only (U7) |

**stage_changes**

| Column | Type | Notes |
| --- | --- | --- |
| deal_id | int → deals | `ON DELETE CASCADE` |
| from_stage | text | |
| to_stage | text | |
| changed_at | timestamp | |

The stage list and its probabilities live in one backend module and are served to the frontend (`GET /api/meta`).

## API

| Method and path | Purpose |
| --- | --- |
| `GET /deals` | All, with organization and contact names, expected revenue and `is_late` |
| `POST /deals`, `GET/PATCH/DELETE /deals/{id}` | CRUD. Applies D8–D12. `GET` includes organization and main contact, and who added and last changed it |
| `GET /deals/{id}/timeline` | Its activities and stage changes, newest first |
| `GET /deals/{id}/delete-impact` | Counts of activities and stage changes deleted |

On `PATCH /deals/{id}`, if `stage` changes and `probability` isn't in the body, the probability becomes the new stage's. If both are sent and the new stage is open, the sent probability is kept.
