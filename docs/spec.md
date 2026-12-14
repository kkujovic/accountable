# Spec: Accountable

What the product is and does today. A change that alters what the product does updates this spec to match.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a sales CRM for one person, running on their own computer. It does the everyday CRM essentials well, and is meant to feel sharp, modern and professional, and to be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with, including leads and customers.
- **Deals**: the potential sales.
- **Pipeline**: the deals as cards on a board, one column per stage.

And four kinds of record:

- **Organization**: a company we do business with. It has many contacts and many deals.
- **Contact**: a person we deal with. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale to an organization, with a stage, a value and a probability of close.
- **Activity**: a note, call or email that happened, or needs to happen, with a contact or deal.

### Who uses it

One salesperson at a B2B software company, on their own computer, every day. The rest of the sales team joins later. No other systems are involved.

### What matters most

1. **Polish:** it looks stunning in a demo, above all the dashboard and the pipeline.
2. **A clean foundation:** the code and the data model are ready to grow into the Business OS, with a sales team, Supabase and deployment, without a rewrite.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One documented command resets the data to the sample data.
- It's built and checked for Google Chrome on a desktop or laptop.

## Decisions

Choices that shape the requirements. The code refers to them by number ("Concern 5").

1. **Stage colors.** The pipeline has six stages, and alerts need a color that doesn't look like a stage. New = Cerulean, Qualified = Marigold, Proposal = Coral, Negotiation = Midnight (Sea Mist in dark mode, Concern 16), Won = Sea Green, Lost = Slate (a muted Midnight). Raspberry is only for alerts (late, overdue, delete).
2. **Contrast.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that small text needs, and Sea Green and Marigold are too pale for text on white. Filled colors carry their text color only on elements at least 14px semibold. Small badges and colored text use a pale tint of the color behind a darker "ink" shade of it (see [Colors](#colors)).
3. **Fonts.** The three brand fonts are bundled with the app through the Fontsource packages, so nothing is loaded from the internet.
4. **One command.** Node.js and uv are installed once, and the first `npm install` needs the internet. After that, `npm run dev` is the single daily command. `docs/STATUS.md` has the steps and versions.
5. **The funnel is cumulative.** A deal counts in every stage up to the furthest one it has reached, so Proposal includes deals now in Negotiation or Won. A lost deal counts up to the furthest stage it reached before it was lost, from its stage history. It covers deals created in the last 6 months (the current month included).
6. **Reopening a won or lost deal.** The deal takes the new stage's probability, as with any move. Its close date stays as it was. A lost reason is cleared. A contact who became a customer stays a customer.
7. **Board size.** All six columns are shown and each scrolls on its own. The board scrolls sideways below 1440px wide. Won and Lost show every closed deal.
8. **The lost reason comes after the move.** A move to Lost happens as soon as the card is dropped (or the edit is saved). A dialog then offers "Save reason" and "Skip". Closing it is the same as Skip. The reason can be added or changed later by editing the deal.
9. **Probability on closed deals.** Won is always 100% and Lost always 0%. The probability can only be edited on open deals.
10. **Stage changes are not activities.** The app records them in a table of their own. They can't be edited or deleted, except with their deal.
11. **A contact's timeline follows the main contact.** It is worked out when it's shown, from the deals where they are the main contact now.
12. **Search and sort happen in the browser.** The list endpoints return every row. The table component is kept apart from data loading, so it can move to server-side paging without changing the screens.
13. **Currency.** Money is in US dollars, shown as `$125,000`, and the `$` counts as the currency. Large totals add "USD" after the figure.
14. **Creating a deal at Won or Lost.** The deal form allows any stage, and the Won and Lost rules apply on creation too.
15. **Today.** "Today" and month boundaries come from the computer's local date. Close dates and follow-up dates are plain dates. Times (when an activity happened, when a stage changed) are stored in UTC and shown in local time.
16. **Dark mode.** Light is the default, and a switch in the sidebar turns dark mode on. The device's own light or dark setting is not followed. The choice is kept in the browser's local storage, not in the database, so each browser has its own and `npm run seed` leaves it alone. Filled colors and the text on them are the same in both modes, except Negotiation: Midnight would be hard to see on a black panel, so in dark mode it is Sea Mist with Midnight text.

## Requirements

Each requirement has an ID so plans, code and tests can point to it.

### General

- **G1** The five sections are reached from a sidebar: Dashboard (the landing page at `/`), Organizations, Contacts, Deals and Pipeline. An address that matches nothing, or a record that doesn't exist, shows a "Not found" page with a link back to the dashboard.
- **G2** Every change is saved to the database at once, and committed before the server replies. It's still there after a browser refresh and after the app restarts.
- **G3** The Organizations, Contacts and Deals tables have a search box, sortable columns (click a heading to sort, click again to reverse; empty values sort last), an Add button above, and Edit and Delete on each row. Clicking a row (outside its buttons) or pressing Enter on it opens the record's page. An empty search result names the search and offers to clear it.
- **G4** Every Delete asks first. The confirmation names the record and, for an organization, contact or deal, says what happens to linked records, with counts, for example: "Acme Corp has 4 contacts and 3 deals. They will be kept, with no organization."
- **G5** Forms check their fields before saving and show a message beside any field that's wrong, including errors the server returns. A failed save shows an error message and keeps what the user typed.
- **G6** Successful saves and deletes show a short confirmation toast.
- **G7** Money is in US dollars, whole dollars on screen, stored as integer cents.
- **G8** Light and dark mode (Concern 16), for a laptop or desktop screen at least 1280px wide, in Google Chrome.
- **G9** No console errors in normal use.
- **G10** The API answers only requests addressed to `localhost` or `127.0.0.1`, so a web page can't reach the data through DNS rebinding. There is no sign-in.
- **G11** A small switch labeled "Dark mode" sits at the bottom of the sidebar, below the Today card, on every page. It changes the whole app at once, including charts, dialogs, menus, tooltips, toasts and the browser's own controls (date pickers, checkboxes, scrollbars). It works with the keyboard, and screen readers hear whether it's on.
- **G12** The app starts in light mode and remembers the choice. After a reload or a restart it opens straight in the chosen mode, with no flash of the other one.

### Organizations

- **O1** Fields: name (required), website, industry, notes.
- **O2** The table shows name, industry, website, number of contacts, number of open deals and open value. Search covers name, industry and website. The page header gives the open value across all organizations.
- **O3** The organization page shows its details (the website opens in a new tab), its contacts, and its deals with stage, value and close date (latest close date first), with buttons to add a contact or a deal already linked to it.
- **O4** Deleting an organization keeps its contacts and deals and leaves them with no organization.

### Contacts

- **C1** Fields: first name (required), last name (required), email (must look like an email address), phone, job title, organization (optional, since a lead may come before we know their company), status (lead, qualified or customer; required, default lead).
- **C2** The table shows name, organization, job title, email, phone and status. Search covers name, organization name, job title, email and phone.
- **C3** A status filter above the table: All, Leads, Qualified, Customers, each with its count. The filter is kept in the URL (`/contacts?status=lead`). "Add contact" starts with the filtered status.
- **C4** The contact page shows their details, their organization (linked), the deals where they're the main contact, and their timeline.
- **C5** The timeline shows, newest first: activities logged on the contact, activities logged on deals where they're the main contact, and stage changes of those deals. Entries from a deal name it.
- **C6** Deleting a contact deletes the activities logged on that contact. Deals where they were the main contact keep going with no main contact.

### Deals

- **D1** Fields: name (required), organization (required), main contact (optional, chosen from all contacts, with the organization's contacts listed first), stage (required), value (required, $0 or more), probability (0–100%), close date (required), lost reason (only for Lost, optional, up to 200 characters). A new deal in the form starts at New, with a close date 30 days ahead. The form shows the expected revenue (value × probability) as it's typed.
- **D2** The table shows name, organization, main contact, stage, value, probability, expected revenue and close date, soonest close date first. Search covers name, organization name and contact name.
- **D3** A deal with no organization (after its organization was deleted) shows "No organization" in the table and on its page. It must be given one the next time it's edited.
- **D4** A deal is **late** when it's open (not Won or Lost) and its close date is before today. A late deal shows a Raspberry "Late" badge with the number of days wherever it's listed, on its page and on its pipeline card, and its close date is in Raspberry.
- **D5** The deal page shows its value, probability, expected revenue, close date, organization and main contact, the lost reason if it's Lost, and its timeline (its activities and stage changes, newest first).
- **D6** Deleting a deal deletes the activities and stage changes on it.
- **D7** Stage probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **D8** When a deal's stage changes, its probability becomes the new stage's. A probability set by hand on an open deal is kept until the stage changes. Won is always 100% and Lost always 0%.
- **D9** When a deal's stage becomes Won or Lost, by any route, its close date becomes today.
- **D10** When a deal's stage becomes Won, its main contact's status becomes customer.
- **D11** When a deal's stage becomes Lost, the app asks for an optional reason (Concern 8). The reason is shown on the deal page, on its card and in a tooltip in the table. It's cleared when the deal leaves Lost, and the server refuses a reason on a deal that isn't Lost.
- **D12** Every change of stage records a stage change ("Moved from Proposal to Negotiation") with the time it happened.
- **D13** In the form, changing the stage updates the probability (and the close date for Won and Lost) on screen at once, so the user sees what will be saved. Going back to the stage the deal started at restores what it had. The server applies the same rules, so they hold for any client.

### Pipeline

- **P1** A board with six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **P2** An open deal's card shows the deal name, organization, value, probability, close date, main contact, and the Late banner if late. A Won or Lost card is compact: name, value, organization and close date, and for Lost its reason if it has one. Clicking a card, or pressing Enter on it, opens the deal page.
- **P3** Drag a card to another column to change its stage. Drag it within a column to change its place. A card can be dropped anywhere in a column and stays exactly where it was dropped, after a refresh and a restart.
- **P4** Moving to Won or Lost on the board applies D9–D11. "Save reason" waits until the move is saved, and the reason dialog closes if the move fails.
- **P5** The board's header shows the number, total value and expected revenue of the open deals (New to Negotiation). Each column's header shows its deal count and total value, and for open stages its expected revenue. Won and Lost are marked "all time".
- **P6** Every figure on the board updates the moment a card is dropped, before the server replies. If the save fails, the card goes back and an error toast says so.
- **P7** Each open stage's column has an "Add deal" button that opens the deal form with that stage set. A new deal goes to the top of its column, wherever it was created.
- **P8** A deal whose stage changes anywhere other than the board (the edit form) goes to the top of its new column.
- **P9** The board can be used with the keyboard: Space picks up a card, the arrows move it (Left and Right go to the next column, at the same place), Space drops it and Escape cancels. Each step is announced to screen readers.
- **P10** A search box filters the cards by deal name, organization or main contact. Header figures still cover every deal. A card dropped while searching lands just before the card it was dropped above, or just after the last one shown.

### Activities

- **A1** Fields: type (note, call or email; required), the contact or the deal it relates to (exactly one, set by where it's logged from and fixed afterwards), description (required), when it happened (required, defaults to now, not in the future, with a minute's allowance for clock drift), follow-up date (optional), done (only with a follow-up date, default not done). Clearing the follow-up date clears done.
- **A2** "Log activity" on a contact page and a deal page opens the activity form.
- **A3** Activities in a timeline can be edited and deleted (with confirmation). A follow-up in a timeline shows its date and a checkbox to mark it done or open again.
- **A4** Timelines are newest first, by when the activity happened, mixed with stage changes by when they happened.

### Dashboard

The header shows today's date, a summary of what has been won this month, and an "Add deal" button.

- **H1** Four headline figures: revenue won this month (with the change from last month, and a trend line), open pipeline value (with the number of open and late deals, and a bar split by stage), expected revenue of the open pipeline (with a bar split by stage), and win rate over the last 6 months (won ÷ (won + lost), by close date, with the counts and a trend line).
- **H2** A line chart of revenue won per month for the last 6 months, current month included, by close date.
- **H3** A bar chart of the number of deals won per month over the same 6 months, with each month's revenue.
- **H4** A ring chart of open value by stage, with expected revenue in the middle and a legend giving each stage's value and expected revenue.
- **H5** A sales funnel: value reaching each stage from New to Won (Concern 5), with the share kept from one stage to the next and the share of it all that was won.
- **H6** Recent activity: the 10 latest activities and stage changes, each with its type, a short description, the contact or deal (linked) and how long ago. A stage change reads "Moved from X to Y".
- **H7** Follow-ups: every activity with a follow-up date that is not done and is overdue or due within the next 7 days (today included), soonest first, overdue ones marked in Raspberry. Each has a "Done" button, which removes it from the list at once and puts it back if the save fails.
- **H8** Every figure matches the data and reflects changes as soon as the user returns to the dashboard, including a deal marked Won and a new follow-up.

### Sample data and commands

- **S1** When the database is new, the backend fills it with sample data. A database the user has emptied isn't refilled. If filling a new database fails, its tables are dropped so the next start tries again. `npm run seed` asks "This deletes all your data and loads the sample data. Type yes to continue", and on "yes" resets the database to the sample data.
- **S2** The sample data portrays a salesperson at a B2B software company selling subscriptions and implementation work: 15 organizations across at least 6 industries, 48 contacts at every status (about half customers), 45 deals from about $5,000 to $250,000 at every stage (open deals mostly due in the next 3 months, 3 or 4 late), Won and Lost deals over the last 6 months (every month has a Won deal), and some Lost deals with reasons.
- **S3** Every deal has a stage history consistent with its stage, so the funnel and the timelines look real. About 80 activities, with about 5 follow-ups overdue and 5 due in the next 7 days.
- **S4** Sample dates are worked out from the day the seed runs, so the data looks current on a fresh start. Apart from that the data is fixed, so every reset gives the same records.
- **S5** `npm run dev` starts the backend and frontend together and, once both are up, opens the dashboard in Chrome (or the default browser if Chrome isn't found). `npm test` runs all tests and fails if any fails. Both work the same on Mac, Linux and Windows.

## Design

### Architecture

```
Chrome ──► Vite dev server (React, :5173) ──/api proxy──► FastAPI (:8000) ──► SQLite (data/accountable.db)
```

- **Frontend** (`frontend/`): React, TypeScript, Vite. Talks only to the JSON API under `/api`. `build` and `typecheck` scripts are in `frontend/package.json`.
- **Backend** (`backend/`): FastAPI, SQLAlchemy Core, Alembic migrations (run at startup), Pydantic models for requests and responses.
- **Database**: one SQLite file, `data/accountable.db` (git-ignored). The `ACCOUNTABLE_DB` setting changes the path, so tests use their own file.
- The business rules (D8–D12, the delete rules, late, follow-ups due, dashboard figures) live in the backend's service layer, never in route handlers or the frontend. The frontend mirrors D8 and D9 on screen for feedback (D13) and for optimistic updates on the board (P6), but the server decides.
- After any change, the frontend refetches everything the change could affect.
- Dark mode is the frontend's alone: no API or database change. Every color is a token, defined in one place with a light and a dark value, and components don't set colors of their own.

### Libraries

| Need | Library |
| --- | --- |
| Routing | React Router |
| Server data and caching | TanStack Query (optimistic updates for the board) |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (core and sortable) |
| Forms and validation | React Hook Form with Zod |
| Dialogs, popovers, tooltips | Radix UI primitives, with cmdk for searchable selects |
| Styling | Tailwind CSS, with the brand as theme tokens |
| Toasts | Sonner |
| Icons | Lucide |
| Dates | date-fns |
| Fonts | Fontsource: Instrument Sans, Instrument Serif, JetBrains Mono |
| Backend | FastAPI, Uvicorn, SQLAlchemy Core, Alembic, Pydantic |
| Running the app | concurrently, wait-on, open |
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
| position | integer | order within its stage column, 0 at the top, with no gaps |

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

The stage list and its probabilities live in one backend module and are served to the frontend (`GET /api/meta`).

### API

All under `/api`, JSON in and out. Money is integer cents, dates are `YYYY-MM-DD`, times are ISO 8601 in UTC. Errors use FastAPI's standard shape with a 4xx status. Unknown fields in a request are refused.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Says the server is up |
| `GET /meta` | Stages (key, label, order, probability, open or closed), contact statuses, activity types |
| `GET /organizations` | All, with contact count, open deal count and open value |
| `POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | CRUD. `GET` includes its contacts and deals |
| `GET /organizations/{id}/delete-impact` | Counts for the delete dialog |
| `GET /contacts?status=` | All, or by status, with organization name |
| `GET /contacts/status-counts` | Counts for the status filter |
| `POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | CRUD. `GET` includes organization and deals |
| `GET /contacts/{id}/timeline` | Activities and stage changes per C5, newest first |
| `GET /contacts/{id}/delete-impact` | Counts of activities deleted and deals left with no main contact |
| `GET /deals` | All, with organization and contact names, expected revenue and `is_late` |
| `POST /deals`, `GET/PATCH/DELETE /deals/{id}` | CRUD. Applies D8–D12. `GET` includes organization and main contact |
| `GET /deals/{id}/timeline` | Its activities and stage changes, newest first |
| `GET /deals/{id}/delete-impact` | Counts of activities and stage changes deleted |
| `POST /deals/{id}/move` | Body `{stage, index}`: moves the deal to place `index` in `stage`'s column and renumbers both columns in one transaction. Applies D8–D12 if the stage changed |
| `GET /pipeline` | Deals grouped by stage in position order, with column totals and board totals |
| `POST /activities`, `GET/PATCH/DELETE /activities/{id}` | CRUD |
| `GET /dashboard` | Everything the dashboard shows (H1–H7) in one response |
| `GET /summary` | The sidebar counts and the Today card figures |
| `POST /test/reset` | Reloads the sample data. Exists only when `ACCOUNTABLE_TEST_MODE=1` |

On `PATCH /deals/{id}`, if `stage` changes and `probability` isn't in the body, the probability becomes the new stage's. If both are sent and the new stage is open, the sent probability is kept.

### Mockup

The design follows mockup C, Ledger (`docs/mockups/mockup-c.html` and `mockup-c.png`), with a smooth curve for the revenue chart. It shows light mode only; dark mode has the same layout in the dark colors under [Colors](#colors). The other mockups in that folder are rejected alternatives. Where the mockup and this spec differ, the spec wins. In particular the app has no "Late" or "Closing this month" chips above the board, no "Log activity" button on the dashboard, and stage bars in place of trend lines for open pipeline and expected revenue (the data model keeps no history of the pipeline).

### Screens

**App frame.** A 256px sidebar sitting on the page color, with no panel behind it. At the top, the Accountable wordmark and the tagline "Sales, kept in order" in italic Instrument Serif. Then the five sections, each with a Lucide icon and, for Organizations, Contacts, Deals and Pipeline, a count of its records (Pipeline counts open deals) in JetBrains Mono. The active section is a pill in the panel color with a Sea Green ink icon. At the bottom, a "Today" card in the panel color lists follow-ups overdue, follow-ups due today and late deals, the overdue and late counts in Raspberry ink. The follow-up lines link to the dashboard's follow-ups and the late deals line to the pipeline. Below the card is the "Dark mode" switch.

The main area has a page header: a small uppercase eyebrow line, the page title in Instrument Sans 30px, and a one-line summary under it in Instrument Serif with its figures in JetBrains Mono. The page's buttons sit on the right, rounded as pills. Content sits in panels (white in light mode, black in dark) with 18px rounded corners and no outline, separated by space, not lines.

**Dashboard.** A 12-column grid.
- Row 1: one wide panel with the four headline figures, side by side. Each has a label, the figure in JetBrains Mono at 28px, and a footer line with a change badge or short note and a small trend line or stage bar.
- Row 2: the revenue line chart (7 columns), a smooth Sea Green curve with a soft Sea Green area fill below it. The hovered month gets a pale band and a filled dot, with a tooltip above the dot giving the month and the revenue. The same figures are in a table for screen readers. Beside it, the deals-won chart (5 columns): one horizontal Marigold bar per month, with the count inside the bar and the revenue at the end of the row. The current month is a paler Marigold, and a note under the chart says it is month to date.
- Row 3: the funnel (12 columns), five arrow-shaped steps in their stage colors, each with the stage name and value. Under each step, the share kept from the step before.
- Row 4: the pipeline ring, follow-ups and recent activity, 4 columns each. Each follow-up has a calendar tile for its date (Raspberry tint when overdue, Marigold tint for today), the text, how overdue or soon it is, the record it's on, and "Done".

**Tables (Organizations, Contacts, Deals).** One shared table component. Above it, the search box (filtering as you type) and, for Contacts, the status filter as segmented pills with counts. Headings show a sort arrow when sorted. Rows are 52px with a pale hover tint, numbers right-aligned in JetBrains Mono, and Edit and Delete as icon buttons that appear on row hover and keyboard focus. Long text ends in an ellipsis, with the full text on hover.

**Record pages.** A back link, then a header card with the record's name, key facts as label and value pairs, and Edit and Delete buttons. The organization page shows contacts and deals side by side below it. The contact and deal pages have linked records on the left and the timeline on the right, with "Log activity" at its top. Each timeline entry has a round type icon, the description, the type and time, the deal it came from if it came from elsewhere, and a follow-up pill with a done checkbox. Stage changes show as a smaller line with the two stage dots.

**Pipeline.** The header gives the open total and expected revenue, with "Add deal" on the right and the search box below. One header per column: arrow-shaped for the four open stages, so they read as a flow, and rounded for Won and Lost, each a pale tint of its stage color. Won and Lost columns are a little narrower. Under each open stage's header, an "Add deal" button, then the cards, straight on the page with no column background or visible scrollbar. An open deal's card is a panel with 14px corners: name, organization, value in JetBrains Mono at 19px, a probability bar in the stage color, then the main contact's initials and name and the close date. A late card has a "Late by N days" banner in Raspberry tint. A lost reason is in italic Instrument Serif. A dragged card lifts with a larger shadow and a slight tilt, and a Cerulean outlined gap opens where it will land.

**Forms and dialogs.** Forms open in a dialog over the page, 520px wide, with labels above fields, required fields marked, and Cancel and Save at the bottom right. Organization and main contact are searchable selects. Delete confirmations are smaller dialogs with a Raspberry Delete button. The lost reason dialog has one text field with a character count, "Save reason" and "Skip".

### Brand

The brand skill (`.claude/skills/brand/SKILL.md`) takes priority over any general design advice.

#### Fonts

- Instrument Sans for headings, labels and body. Page titles 30px semibold, panel titles 16px semibold, body 14px.
- Instrument Serif for the sidebar tagline, the summary line under each page title, lost reasons and empty-state messages.
- JetBrains Mono for money, percentages, counts, dates in tables and IDs.

#### Colors

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `page` | `#F0F4F5` | `#04232E` | Page background |
| `panel` | `#FFFFFF` | `#000000` | Panels, cards and dialogs |
| `soft` | `#F4F7F8` | `#10252E` | Form fields, row hover, chart tracks |
| `hairline` | `#EDF2F3` | `#1C2E36` | Lines between rows |
| `ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Text |
| `ink-muted` | `#53707A` | `#93A9B1` | Secondary text |
| `sea-green` | `#06D6A0` | same | Primary buttons (Midnight text), Won, revenue line |
| `sea-green-ink` | `#047A5B` | `#5CE6C0` | Sea Green text and links |
| `marigold` | `#FFC145` | same | Qualified, deals-won bars (Midnight text) |
| `marigold-ink` | `#8A5A00` | `#FFD27A` | Marigold text |
| `coral` | `#F78C6B` | same | Proposal (Midnight text) |
| `coral-ink` | `#B4502F` | `#FFAC93` | Coral text |
| `cerulean` | `#118AB2` | same | New, information, focus rings |
| `cerulean-ink` | `#0E7596` | `#6CC5E3` | Cerulean text and links |
| `raspberry` | `#EF476F` | same | Late, overdue, delete |
| `raspberry-ink` | `#C9284F` | `#FF8AA5` | Raspberry text |
| `negotiation` | `#073B4C` (white text) | `#CDD8DB` (Midnight text) | Negotiation |
| `slate` | `#5B7A85` | same | Lost (white text) |

Each color also has a tint for pill, badge and column header backgrounds, with its ink shade as the text. Tints are pale in light mode and deep in dark mode: Sea Green `#0B3D32`, Marigold `#40300A`, Coral `#46241A`, Cerulean `#0B3A4C`, Raspberry `#471828`, Negotiation `#2B3D44`, Lost `#1C2E36`.

A few things don't follow the table:

- Text on Sea Green, Marigold and Coral stays Midnight in dark mode.
- Delete buttons are `#C9284F` with white text in both modes.
- Tooltips and the selected status filter pill are Midnight with white text in light mode, and Sea Mist with Midnight text in dark mode.
- The backdrop behind a dialog is Midnight at 32% in light mode and black at 60% in dark mode.
- In dark mode, a list that opens over a dialog is `soft`, so it stands out from the black dialog.

In both modes, text on the page, a panel or a tint is at least 4.5:1. Text on a filled color follows Concern 2.

#### Rules

- Panels are rounded with no outline. No border on one edge of a panel, no line across the top of the page.
- Gradients only for the area under the revenue line.
- Labels are short and plain: "Add deal", "Log activity", "Mark done". No exclamation marks.
- Money always shows its currency (Concern 13).

## Testing

`npm test` runs the three suites below and fails if any test fails. None of them touches the user's data. The two unit suites also fail if their coverage is under 80%.

`npm run check` runs the formatting, lint, type and secret checks, with a complexity limit of 15 per function, and then `npm test`. `AGENTS.md` lists them.

- **Backend (pytest, `backend/tests/`)**: the business rules, the delete rules, timelines, dashboard figures, moving and renumbering, persistence and the sample data. Each test gets a fresh database.
- **Frontend (Vitest, `frontend/src/`)**: formatting, the stage rules on screen (D13), the table, the forms and the board's optimistic totals (P6). The board's move cases are shared with the backend (`backend/tests/move_cases.json`).
- **End to end (Playwright in installed Chrome, `e2e/`)**: one file per acceptance criterion 1 to 7 (`sc1` to `sc7`), and one for criterion 9, plus a smoke test of every route. The run starts its own servers on ports 8100 and 5273 with `data/e2e.db`, and each test fails on any browser console error.

### Acceptance criteria

1. Someone non-technical can start Accountable with the one documented command, land on the dashboard, and see sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first, and linked records end up as described above. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to.
4. Dragging a deal to another column changes its stage and probability, and the deals list shows both. A card dropped anywhere in a column stays there after a refresh. The board's and columns' figures change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. Moving to Won or Lost applies D9 to D11.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does each change of stage. An activity on a deal also appears in its main contact's timeline. Follow-ups that are overdue or due in the next 7 days show on the dashboard until they're marked done.
6. The dashboard's figures match the data, and reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand in both modes. The dashboard has a line chart, a bar chart and a visual of the pipeline.
8. Someone has used it end to end in Chrome the way a salesperson would, by hand: every section and every action above, with refreshes and restarts along the way and `npm run seed` at the end, each screen checked by eye in both light and dark mode, and no errors in the browser's console. Passing tests is necessary, but it isn't enough.
9. The "Dark mode" switch turns the whole app dark or light from any page, and the choice is still there after a reload.

## Ready to grow

- Business rules sit in a service layer and the database is reached only through SQLAlchemy Core and Alembic migrations, so moving to Postgres on Supabase changes the connection, not the code.
- Each table has room for an `owner_id` or `created_by` without changing existing columns.
- Stages are data served by `/api/meta`, so making them editable doesn't touch the screens.
- The API has no assumption of a single user beyond having no sign-in.

## Not in the product

Sign-in, user accounts or several users; a record of who did what; use from beyond the computer it runs on; following the device's light or dark setting; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; undo; bulk edits; filters on the Won and Lost columns.
