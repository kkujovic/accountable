# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that can be built and tested. Where the intent leaves a choice open, this spec makes one and says so. The intent wins if the two ever disagree.

## Concerns

Each concern below was raised while writing this spec and has been agreed with the student. The rest of the spec follows these decisions.

1. **Six stage colors, but the brand has five series colors and one of them means "alert".** The brand gives Sea Green, Marigold, Coral, Cerulean, then Raspberry for things side by side. The pipeline has six stages, and late deals and overdue follow-ups need an alert color that doesn't look like a stage.
   *Agreed:* New = Cerulean, Qualified = Marigold, Proposal = Coral, Negotiation = Midnight, Won = Sea Green, Lost = Slate (a muted Midnight, `#5B7A85`). Raspberry is kept for alerts only (late, overdue, delete).

2. **Some brand pairings fail accessibility for small text.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that small text needs. Sea Green and Marigold on white are 1.9:1 and 1.6:1.
   *Agreed:* filled colors with their brand text color only on elements at least 14px semibold (buttons, large pills). Small badges and colored text use a pale tint of the color behind a darker "ink" shade of it (see [Colors](#colors)), each 4.5:1 or better.

3. **Google Fonts versus "no internet connection".** Loading fonts from Google's servers breaks the offline requirement.
   *Agreed:* bundle the three fonts with the app through the Fontsource npm packages, which ship the same Google Fonts files.

4. **"One command" still needs a few things installed first.** Node.js (24 or later) and uv have to be installed, and the first `npm install` needs the internet to download dependencies. Python 3.12 can be fetched by uv itself.
   *Agreed:* `docs/STATUS.md` documents a one-time setup (install Node and uv, then `npm install`) and then the single daily command, `npm run dev`, which also opens Chrome on the dashboard. After setup, no internet connection is needed.

5. **What the sales funnel measures.** "How much value reaches each stage" could mean the value sitting in each stage today, or the value that has ever got that far.
   *Agreed:* the funnel is cumulative: a deal counts in every stage up to the furthest one it has reached, so Proposal includes deals now in Negotiation or Won. A lost deal counts up to the furthest stage it reached before it was lost, taken from its stage history. It covers deals created in the last 6 months, matching the charts.

6. **Reopening a won or lost deal.** The intent says what happens when a deal moves to Won or Lost, but not when it moves back out.
   *Agreed:* the deal takes the new stage's probability, as with any move. Its close date stays as it was (the user edits it if needed). A lost reason is cleared when the deal leaves Lost. A contact who became a customer stays a customer.

7. **Won and Lost columns on the board grow forever.** Every closed deal ends up there, so those columns get long, and six full columns are tight on a 1366px laptop screen.
   *Agreed:* all six columns are shown, each scrolls on its own, and the board scrolls sideways below 1440px wide. Won and Lost show every closed deal for the MVP. A "last 90 days" filter for those two columns is a likely next step.

8. **Moving to Lost asks for a reason. What if the user closes the dialog?**
   *Agreed:* the move happens as soon as the card is dropped (or the edit is saved). The dialog then offers "Save reason" and "Skip". Closing it is the same as Skip. The reason can be added or changed later by editing the deal.

9. **Probability on won and lost deals.** A hand-set probability is kept until the stage changes, but a Won deal at 60% would make the figures wrong.
   *Agreed:* Won is always 100% and Lost always 0%. The probability field is only editable on open deals.

10. **Stage changes in the timeline.** These are written by the app, not the user.
    *Agreed:* they are stored as stage changes in a table of their own, not as activities. They can't be edited or deleted, except with their deal. They show in the deal's timeline, in its main contact's timeline and in the dashboard's recent activity.

11. **Which contact sees a deal's activities.** If a deal's main contact changes, should its activities move to the new contact's timeline?
    *Agreed:* yes. A contact's timeline is worked out when it's shown, from the deals where they are the main contact now.

12. **Search and sort in the browser or on the server.** One person's data is a few hundred rows, and searching in the browser is instant. A sales team later could mean tens of thousands.
    *Agreed:* for the MVP the list endpoints return every row and the tables search and sort in the browser. The table component is kept apart from the data loading, so it can switch to server-side paging later without changing the screens.

13. **Showing the currency.** The brand says money is always shown with its currency. The MVP has only US dollars.
    *Agreed:* money is shown as `$125,000`, and the `$` counts as the currency. Large totals on the dashboard and the board add "USD" after the figure. When a second currency arrives, amounts change to `US$125,000`.

14. **Creating a deal at Won or Lost.** The deal form lets you pick any stage.
    *Agreed:* the Won and Lost rules (today's close date, contact becomes a customer, ask for a reason) apply whenever a deal's stage becomes Won or Lost, including when it's created.

15. **What "today" means.** Late deals, overdue follow-ups and the month charts all depend on the date.
    *Agreed:* "today" and month boundaries come from the computer's local date. Dates without a time (close dates, follow-up dates) are stored as plain dates. Times (when an activity happened, when a stage changed) are stored in UTC and shown in local time.

## Requirements

Each requirement has an ID so the plan and the tests can point to it.

### General

- **G1** The app has five sections, reached from a sidebar: Dashboard (the landing page at `/`), Organizations, Contacts, Deals and Pipeline.
- **G2** Every change is saved to the database at once. It's still there after a browser refresh and after the app restarts.
- **G3** Every table has: a search box, sortable columns (click a heading to sort, click again to reverse), an Add button, and Edit and Delete on each row. Clicking a row (outside its buttons) opens the record's page.
- **G4** Every Delete asks first. The confirmation names the record and says exactly what happens to linked records, with counts, for example: "Acme Corp has 4 contacts and 3 deals. They will be kept, with no organization."
- **G5** Forms check their fields before saving and show a message beside any field that's wrong. A failed save shows an error message and keeps what the user typed.
- **G6** Successful saves and deletes show a short confirmation toast.
- **G7** Money is in US dollars, whole dollars on screen, stored as integer cents.
- **G8** Light mode only, for a laptop or desktop screen at least 1280px wide, in Google Chrome.
- **G9** No console errors in normal use.

### Organizations

- **O1** Fields: name (required), website, industry, notes.
- **O2** The table shows name, industry, website, number of contacts, number of open deals and open pipeline value. Search covers name, industry and website.
- **O3** The organization page shows its details, its contacts and its deals (with stage, value and close date), with buttons to add a contact or a deal already linked to it.
- **O4** Deleting an organization keeps its contacts and deals and leaves them with no organization.

### Contacts

- **C1** Fields: first name (required), last name (required), email, phone, job title, organization (optional), status (lead, qualified or customer; required, default lead).
- **C2** The table shows name, organization, job title, email, phone and status. Search covers name, email, phone, job title and organization name.
- **C3** A status filter above the table: All, Leads, Qualified, Customers, each with its count. The filter is kept in the URL (`/contacts?status=lead`).
- **C4** The contact page shows their details, their organization (linked), the deals where they're the main contact, and their timeline.
- **C5** The timeline shows, newest first: activities logged on the contact, activities logged on deals where they're the main contact, and stage changes of those deals.
- **C6** Deleting a contact deletes the activities logged on that contact. Deals where they were the main contact keep going with no main contact.

### Deals

- **D1** Fields: name (required), organization (required), main contact (optional, chosen from all contacts, with the organization's contacts listed first), stage (required), value (required, $0 or more), probability (0–100%), close date (required), lost reason (only for Lost, optional, up to 200 characters).
- **D2** The table shows name, organization, main contact, stage, value, probability, expected revenue and close date. Search covers name, organization name and contact name.
- **D3** A deal with no organization (after its organization was deleted) shows "No organization" in the table and on its page. Its edit form requires an organization before it can be saved.
- **D4** A deal is **late** when it's open (not Won or Lost) and its close date is before today. A late deal shows a Raspberry "Late" badge with the number of days in the table, on its page and on its pipeline card, and its close date is in Raspberry.
- **D5** The deal page shows its details, organization, main contact, the lost reason if it has one, and its timeline (its activities and stage changes, newest first).
- **D6** Deleting a deal deletes the activities and stage changes on it.
- **D7** Stage probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **D8** When a deal's stage changes, its probability becomes the new stage's. A probability set by hand on an open deal is kept until the stage changes. Won is always 100% and Lost always 0%.
- **D9** When a deal's stage becomes Won or Lost, by any route, its close date becomes today.
- **D10** When a deal's stage becomes Won, its main contact's status becomes customer.
- **D11** When a deal's stage becomes Lost, the app asks for an optional reason (see Concern 8). The reason is shown on the deal page, on its card and in a tooltip in the table. It's cleared when the deal leaves Lost.
- **D12** Every change of stage records a stage change ("Moved from Proposal to Negotiation") with the time it happened.
- **D13** In the edit form, changing the stage updates the probability field (and the close date for Won and Lost) on screen at once, so the user sees what will be saved. The server applies the same rules, so they hold for any client.

### Pipeline

- **P1** A board with six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **P2** Each card shows the deal name, organization, value, probability, close date, main contact's initials, and the Late badge if late. A Lost card shows its reason if it has one. Clicking a card opens the deal page.
- **P3** Drag a card to another column to change its stage. Drag it within a column to change its place. A card can be dropped anywhere in a column and stays exactly where it was dropped, after a refresh and a restart.
- **P4** Moving to Won or Lost on the board applies D9–D11.
- **P5** The board's header shows the total value and expected revenue of the open deals (New to Negotiation). Each column's header shows its own deal count, total value and expected revenue.
- **P6** Every figure on the board updates the moment a card is dropped, before the server replies. If the save fails, the card goes back and an error toast says so.
- **P7** Each column has an "Add deal" button that opens the deal form with that stage set. The new deal goes at the top of the column.
- **P8** A deal whose stage changes anywhere other than the board (the edit form) goes to the top of its new column.
- **P9** The board can be used with the keyboard as well as the mouse (dnd-kit's keyboard sensor).

### Activities

- **A1** Fields: type (note, call or email; required), the contact or the deal it relates to (exactly one; set by where it's logged from), description (required), when it happened (required, defaults to now, not in the future), follow-up date (optional), done (only with a follow-up date, default not done).
- **A2** "Log activity" on a contact page and a deal page opens the activity form.
- **A3** Activities in a timeline can be edited and deleted (with confirmation). A follow-up in a timeline shows its date and a checkbox to mark it done.
- **A4** Timelines are newest first, by when the activity happened, mixed with stage changes by when they happened.

### Dashboard

- **H1** Four headline figures: revenue won this month (with the change from last month), open pipeline value, expected revenue of the open pipeline, and win rate over the last 6 months (won ÷ (won + lost), by close date).
- **H2** A line chart of revenue won per month for the last 6 months, current month included, by close date.
- **H3** A bar chart of the number of deals won per month over the same 6 months.
- **H4** A pipeline visual: a bar for each open stage with its value and expected revenue, each bar in its stage color.
- **H5** A sales funnel: value reaching each stage from New to Won, per Concern 5, with the share kept from one stage to the next.
- **H6** Recent activity: the 10 latest activities and stage changes, each with its type, a short description, the contact or deal (linked) and how long ago.
- **H7** Follow-ups: every activity with a follow-up date that is not done and is before today (overdue) or within the next 7 days (today included), soonest first, overdue ones marked in Raspberry. Each has a checkbox to mark it done, which removes it from the list.
- **H8** Every figure matches the data and reflects changes as soon as the user returns to the dashboard, including a deal marked Won and a new follow-up.

### Sample data and commands

- **S1** When the database is new, the backend fills it with sample data. `npm run seed` asks "This deletes all your data and loads the sample data. Type yes to continue", and on "yes" resets the database to the sample data.
- **S2** The sample data portrays a salesperson at a B2B software company selling subscriptions and implementation work. About 15 organizations across at least 6 industries, about 45 contacts (about half customers, the rest split between leads and qualified), about 40 deals from about $5,000 to $250,000: open deals in every open stage (some expected to close in the next 3 months, 3 or 4 late), and Won and Lost deals spread over the last 6 months (every month has at least one Won deal, so the charts have no gaps). Some Lost deals have reasons.
- **S3** Every deal has a stage history consistent with its stage, so the funnel and the timelines look real. About 80 activities, with about 5 follow-ups overdue and 5 due in the next 7 days.
- **S4** Sample dates are worked out from the day the seed runs, so the data always looks current on a fresh start. The sample data is fixed apart from that, so every reset gives the same records.
- **S5** `npm run dev` starts the backend and frontend together and opens Chrome on the dashboard. `npm test` runs all tests and fails if any fails. Both work the same on Mac, Linux and Windows.

## Design

### Architecture

```
Chrome ──► Vite dev server (React, :5173) ──/api proxy──► FastAPI (:8000) ──► SQLite (data/accountable.db)
```

- **Frontend** (`frontend/`): React, TypeScript, Vite. Talks only to the JSON API under `/api`.
- **Backend** (`backend/`): FastAPI, SQLAlchemy Core, Alembic migrations, Pydantic models for requests and responses.
- **Database**: one SQLite file, `data/accountable.db` (git-ignored). The path comes from the `ACCOUNTABLE_DB` setting, so tests use their own file.
- The business rules (D8–D12, the delete rules, late, follow-ups due, dashboard figures) live in the backend's service layer, never in route handlers or the frontend. The frontend mirrors D8 and D9 on screen for feedback (D13) and for optimistic updates on the board (P6), but the server decides.

### Libraries

| Need | Library |
| --- | --- |
| Routing | React Router |
| Server data and caching | TanStack Query (optimistic updates for the board) |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (core and sortable) |
| Forms and validation | React Hook Form with Zod |
| Dialogs, menus, selects, tooltips | Radix UI primitives |
| Styling | Tailwind CSS, with the brand as theme tokens |
| Toasts | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts | Fontsource: Instrument Sans, Instrument Serif, JetBrains Mono |
| Backend | FastAPI, Uvicorn, SQLAlchemy Core, Alembic, Pydantic |
| Running both | concurrently |
| Tests | Vitest and Testing Library; pytest; Playwright Test with `channel: "chrome"` |

### Data model

Every table has an integer `id` primary key and `created_at` / `updated_at` timestamps (UTC). Names are chosen to carry over to Postgres on Supabase. Foreign keys are switched on in SQLite.

**organizations**

| Column | Type | Notes |
| --- | --- | --- |
| name | text | required |
| website | text | nullable |
| industry | text | nullable |
| notes | text | nullable |

**contacts**

| Column | Type | Notes |
| --- | --- | --- |
| first_name, last_name | text | required |
| email, phone, job_title | text | nullable |
| organization_id | int → organizations | nullable, `ON DELETE SET NULL` |
| status | text | `lead`, `qualified` or `customer` (check constraint) |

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
| position | integer | order within its stage column, 0 at the top |

**activities**

| Column | Type | Notes |
| --- | --- | --- |
| type | text | `note`, `call`, `email` |
| contact_id | int → contacts | nullable, `ON DELETE CASCADE` |
| deal_id | int → deals | nullable, `ON DELETE CASCADE` |
| description | text | required |
| occurred_at | timestamp | required |
| follow_up_date | date | nullable |
| follow_up_done | boolean | default false |

A check constraint makes exactly one of `contact_id` and `deal_id` set.

**stage_changes**

| Column | Type | Notes |
| --- | --- | --- |
| deal_id | int → deals | `ON DELETE CASCADE` |
| from_stage | text | |
| to_stage | text | |
| changed_at | timestamp | |

Indexes on every foreign key, on `deals(stage, position)`, on `activities(follow_up_date)` and on `activities(occurred_at)`.

The stage list and its probabilities live in one backend module and are served to the frontend (`GET /api/meta`), so neither side hard-codes them twice.

### API

All under `/api`, JSON in and out. Money is integer cents, dates are `YYYY-MM-DD`, times are ISO 8601 in UTC. Errors use FastAPI's standard shape with a 4xx status.

| Method and path | Purpose |
| --- | --- |
| `GET /meta` | Stages (key, label, probability, open or closed), contact statuses, activity types |
| `GET /organizations` | All, with contact count, open deal count and open value |
| `POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | CRUD. `GET` includes its contacts and deals |
| `GET /organizations/{id}/delete-impact` | Counts for the delete dialog |
| `GET /contacts?status=` | All, or by status, with organization name |
| `POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | CRUD. `GET` includes organization and deals |
| `GET /contacts/{id}/timeline` | Activities and stage changes per C5, newest first |
| `GET /contacts/{id}/delete-impact` | Counts of activities deleted and deals left with no main contact |
| `GET /deals` | All, with organization and contact names, expected revenue and `is_late` |
| `POST /deals`, `GET/PATCH/DELETE /deals/{id}` | CRUD. Applies D8–D12 |
| `GET /deals/{id}/timeline` | Its activities and stage changes, newest first |
| `GET /deals/{id}/delete-impact` | Count of activities deleted |
| `POST /deals/{id}/move` | Body `{stage, index}`: moves the deal to place `index` in `stage`'s column and renumbers both columns in one transaction. Applies D8–D12 if the stage changed |
| `GET /pipeline` | Deals grouped by stage in position order, with column totals and board totals |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | CRUD |
| `GET /dashboard` | Everything the dashboard shows (H1–H7) in one response |

On `PATCH /deals/{id}`, if `stage` changes and `probability` isn't in the body, the probability becomes the new stage's. If both are sent and the new stage is open, the sent probability is kept (the user changed both in the form).

### Chosen mockup

The student chose **mockup C, Ledger** (`docs/mockups/mockup-c.html` and `mockup-c.png`), with one change taken from mockup A: the revenue chart is a smooth curve, not straight segments. The mockup already shows this change. The screens below describe the chosen design, and the build matches the mockup wherever this spec doesn't say otherwise.

Two things in the mockup go beyond the intent and are left out of the MVP:

- The "Late" and "Closing this month" filter chips above the board. The board's search box stays.
- Trend lines under the open pipeline and expected revenue figures. Showing them would need a record of the pipeline's value each month, which the data model doesn't keep. Those two figures show a thin bar split by stage instead. Revenue won and win rate keep their trend lines, worked out from closed deals.

### Screens

The app frame: a 256px sidebar sitting on the `#F0F4F5` page, with no panel behind it. At the top, the Accountable wordmark and the tagline "Sales, kept in order" in italic Instrument Serif. Then the five sections, each with a Lucide icon and, for Organizations, Contacts, Deals and Pipeline, a count of its records (Pipeline counts open deals) in JetBrains Mono. The active section is a white pill with a Sea Green ink icon. At the bottom, a white "Today" card lists follow-ups overdue, follow-ups due today and late deals, the overdue and late counts in Raspberry ink; each line links to where those records are.

The main area has a page header: a small uppercase eyebrow line (the date on the dashboard, "22 open deals" on the pipeline), the page title in Instrument Sans 30px, and a one-line summary under it in Instrument Serif with its figures in JetBrains Mono, such as "December so far: **$141,500 USD** won from 2 deals." The page's buttons sit on the right, rounded as pills. Content sits in white panels with 18px rounded corners and no outline, separated by space, not lines.

**Dashboard.** A 12-column grid.
- Row 1: one wide panel with the four headline figures (H1), side by side. Each has a label, the figure in JetBrains Mono at 28px, and a footer line: a change badge or a short note, with a small trend line (revenue won, win rate) or stage bar (open pipeline, expected revenue) on the right.
- Row 2: the revenue line chart (H2, 7 columns), a smooth Sea Green curve with a soft Sea Green area fill below it (the one gradient on the page). Months are labels along the bottom, the hovered month gets a pale band behind it and a filled dot, and a Midnight tooltip above the dot gives the month and the revenue in USD. Beside it, the deals-won chart (H3, 5 columns): one horizontal Marigold bar per month, with the count inside the bar and the revenue at the end of the row. The current month is a paler Marigold, since it isn't over, and a note under the chart says so.
- Row 3: the funnel (H5, 12 columns), five arrow-shaped steps from New to Won in their stage colors, each with the stage name and its value in USD (14px or larger, so white text on Cerulean and Midnight passes the contrast rule). Under each step, the share kept from the step before ("91% kept from New").
- Row 4: the pipeline visual (H4, 4 columns), a ring chart of open value by stage with expected revenue in the middle and a legend giving each stage's value and expected revenue; follow-ups (H7, 4 columns), each with a calendar tile for its date (Raspberry tint when overdue, Marigold tint for today), the text, how overdue or soon it is, the record it's on, and a "Done" button; and recent activity (H6, 4 columns), a list with a rounded icon per type and the record and time under each entry.

**Tables (Organizations, Contacts, Deals).** One shared table component. Above the table: the search box (with a search icon, filtering as you type) and, for Contacts, the status filter as segmented pills with counts. Headings show a sort arrow when sorted. Rows are 52px with a pale hover tint, numbers right-aligned in JetBrains Mono, and Edit and Delete as icon buttons that appear on row hover and on keyboard focus. An empty search result says "No contacts match ‘xyz’" with a button to clear the search.

**Record pages.** A header card with the record's name, key facts as label and value pairs, and Edit and Delete buttons. Below, a two-column layout: linked records on the left (organization page: contacts and deals tables; contact page: organization card and deals list; deal page: organization and main contact cards), and the timeline on the right with the "Log activity" button at its top. Each timeline entry has a round type icon, the description, the related record if it came from elsewhere ("on deal Acme renewal"), the time, and a follow-up pill with a done checkbox. Stage changes show as a smaller line with the two stage dots: "Moved from Proposal to Negotiation".

**Pipeline.** The header summary gives the open total and expected revenue, with "Add deal" on the right and the search box below. Across the top of the board, one header per column: arrow-shaped for the four open stages, so they read as a flow, and rounded for Won and Lost. Each header is a pale tint of its stage color with a stage dot, the name, the count, the value and the expected revenue (Won and Lost show their totals). Won and Lost columns are a little narrower. Under each open stage's header, an "Add deal" button, then the cards, straight on the grey page with no column background. An open deal's card is white with 14px corners: the deal name, the organization, the value in JetBrains Mono at 19px, a probability bar in the stage color, then the main contact's initials and name and the close date. A late card has a "Late by N days" banner at the top in Raspberry tint, and its close date is in Raspberry ink. Won and Lost cards are compact: name, value, organization and close date, and for Lost the reason in italic Instrument Serif. While a card is dragged it lifts with a larger shadow and a slight tilt, and a Cerulean outlined gap opens where it will land.

**Forms and dialogs.** Forms open in a Radix dialog over the page, 520px wide, with labels above fields, required fields marked, and Save and Cancel at the bottom right. The organization and contact fields in the deal form are searchable selects. Delete confirmations are smaller dialogs with a Raspberry Delete button and the impact text from G4. The lost reason dialog has one text field, "Save reason" and "Skip".

### Brand

The brand skill takes priority over any general design advice.

#### Fonts

- Instrument Sans for headings, labels and body. Page titles 28px semibold, panel titles 16px semibold, body 14px.
- Instrument Serif for the sidebar tagline, the summary line under each page title, lost reasons on the board and empty-state messages.
- JetBrains Mono for money, percentages, counts, dates in tables and IDs.

#### Colors

| Token | Value | Use |
| --- | --- | --- |
| `page` | `#F0F4F5` | Page background |
| `panel` | `#FFFFFF` | Panels and cards |
| `ink` | `#073B4C` Midnight | Text, Negotiation |
| `ink-muted` | `#53707A` | Secondary text (5.3:1 on white) |
| `sea-green` | `#06D6A0` | Primary buttons (Midnight text), Won, revenue line |
| `sea-green-ink` | `#047A5B` | Sea Green text and links on light backgrounds |
| `marigold` | `#FFC145` | Qualified, deals-won bars (Midnight text) |
| `marigold-ink` | `#8A5A00` | Marigold text on light backgrounds |
| `coral` | `#F78C6B` | Proposal (Midnight text) |
| `coral-ink` | `#B4502F` | Coral text on light backgrounds |
| `cerulean` | `#118AB2` | New, information |
| `cerulean-ink` | `#0E7596` | Cerulean text and small white-on-Cerulean labels |
| `raspberry` | `#EF476F` | Late, overdue, delete |
| `raspberry-ink` | `#C9284F` | Raspberry text and small white-on-Raspberry labels |
| `slate` | `#5B7A85` | Lost |

Each color also has a tint at about 12% on white for pill and badge backgrounds, with its `-ink` shade as the text. Every text pairing is at least 4.5:1.

#### Rules

- Panels are rounded with no outline. No border on one edge of a panel, no line across the top of the page.
- Gradients only for the area under the revenue line.
- Labels are short and plain: "Add deal", "Log activity", "Mark done". No exclamation marks.
- Money always shows its currency (Concern 13).

### Testing

- **Backend (pytest)**: every rule in D8–D12, C5, O4, C6, D6, late deals, follow-ups due, each dashboard figure, the funnel, moving and renumbering positions, and the seed producing the expected counts. Each test gets a fresh database.
- **Frontend (Vitest)**: money and date formatting, the table's search and sort, the form's stage-change behavior (D13), and the board's optimistic totals (P6).
- **End to end (Playwright, installed Chrome)**: one test per success criterion in the intent, on a test database of its own, with the backend and frontend started by the test run. Each test fails on any browser console error.
- Before the MVP is called done, a person uses every section and action in Chrome and checks each screen by eye (success criterion 8).

### Ready to grow

- Business rules sit in a service layer and the database is reached only through SQLAlchemy Core and Alembic migrations, so moving to Postgres on Supabase changes the connection, not the code.
- Each table has room for an `owner_id` or `created_by` later without changing existing columns.
- Stages are data served by `/api/meta`, so making them editable later doesn't touch the screens.
- The API has no assumption of a single user beyond having no sign-in.

## Not in the MVP

As in the intent: sign-in, user accounts or several users; dark mode or a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data. Also not in this spec: undo, bulk edits, and filters on the Won and Lost columns.
