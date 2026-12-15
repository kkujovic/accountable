# Spec: Dashboard

The landing page: how sales are going at a glance. Part of [the spec](../spec.md).

## Decisions

Concern 5. **The funnel is cumulative.** A deal counts in every stage up to the furthest one it has reached, so Proposal includes deals now in Negotiation or Won. A lost deal counts up to the furthest stage it reached before it was lost, from its stage history. It covers deals created in the last 6 months (the current month included).

## Requirements

The header shows today's date, a summary of what has been won this month, and an "Add deal" button.

- **H1** Four headline figures: revenue won this month (with the change from last month, and a trend line), open pipeline value (with the number of open and late deals, and a bar split by stage), expected revenue of the open pipeline (with a bar split by stage), and win rate over the last 6 months (won ÷ (won + lost), by close date, with the counts and a trend line).
- **H2** A line chart of revenue won per month for the last 6 months, current month included, by close date.
- **H3** A bar chart of the number of deals won per month over the same 6 months, with each month's revenue.
- **H4** A ring chart of open value by stage, with expected revenue in the middle and a legend giving each stage's value and expected revenue.
- **H5** A sales funnel: value reaching each stage from New to Won (Concern 5), with the share kept from one stage to the next and the share of it all that was won.
- **H6** Recent activity: the 10 latest activities and stage changes, each with its type, a short description, the contact or deal (linked) and how long ago, and for an activity the initials of who logged it (U8). A stage change reads "Moved from X to Y".
- **H7** Follow-ups: every activity with a follow-up date that is not done and is overdue or due within the next 7 days (today included), soonest first, overdue ones marked in Raspberry. Each has a "Done" button, which removes it from the list at once and puts it back if the save fails.
- **H8** "Today" and "this month" are the viewer's (Concern 15). Every figure matches the data and reflects changes as soon as the user returns to the dashboard, including a deal marked Won and a new follow-up.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /dashboard` | Everything the dashboard shows (H1–H7) in one response |

## Screen

**Dashboard.** A 12-column grid.
- Row 1: one wide panel with the four headline figures, side by side. Each has a label, the figure in JetBrains Mono at 28px, and a footer line with a change badge or short note and a small trend line or stage bar.
- Row 2: the revenue line chart (7 columns), a smooth Sea Green curve with a soft Sea Green area fill below it. The hovered month gets a pale band and a filled dot, with a tooltip above the dot giving the month and the revenue. The same figures are in a table for screen readers. Beside it, the deals-won chart (5 columns): one horizontal Marigold bar per month, with the count inside the bar and the revenue at the end of the row. The current month is a paler Marigold, and a note under the chart says it is month to date.
- Row 3: the funnel (12 columns), five arrow-shaped steps in their stage colors, each with the stage name and value. Under each step, the share kept from the step before.
- Row 4: the pipeline ring, follow-ups and recent activity, 4 columns each. Each follow-up has a calendar tile for its date (Raspberry tint when overdue, Marigold tint for today), the text, how overdue or soon it is, the record it's on, and "Done".
