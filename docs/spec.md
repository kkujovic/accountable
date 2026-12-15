# Spec: Accountable

What the product is and does today, in summary, with an index of the area files that hold the detail. A change that alters what the product does updates this file and the area files it affects to match.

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

## Index

The detail lives in one file per area in `docs/specs/`. Read this file first, then only the area files a change touches.

| Area | File | Holds |
| --- | --- | --- |
| General | [general.md](specs/general.md) | G1–G12, Concerns 12, 13, 15 and 16, `GET /summary`, the app frame, tables, record pages, forms and dialogs |
| Organizations | [organizations.md](specs/organizations.md) | O1–O4, the `organizations` table and its routes |
| Contacts | [contacts.md](specs/contacts.md) | C1–C6, Concern 11, the `contacts` table and its routes |
| Deals | [deals.md](specs/deals.md) | D1–D13, Concerns 6, 8, 9, 10 and 14, the `deals` and `stage_changes` tables and their routes |
| Pipeline | [pipeline.md](specs/pipeline.md) | P1–P10, Concern 7, the move and pipeline routes and the board screen |
| Activities | [activities.md](specs/activities.md) | A1–A4, the `activities` table and its routes |
| Dashboard | [dashboard.md](specs/dashboard.md) | H1–H8, Concern 5, `GET /dashboard` and the dashboard screen |
| Sample data and commands | [sample-data.md](specs/sample-data.md) | S1–S5, Concern 4 and `POST /test/reset` |
| Architecture | [architecture.md](specs/architecture.md) | The parts of the app, libraries, data model and API conventions, `GET /health` and `GET /meta` |
| Brand | [brand.md](specs/brand.md) | Concerns 1–3, the mockup, fonts, colors and visual rules |
| Testing | [testing.md](specs/testing.md) | The test suites and acceptance criteria 1–9 |

### Decisions

Choices that shape the requirements. The code refers to them by number ("Concern 5"). Each lives in the area file it shapes:

| Concern | File |
| --- | --- |
| 1 Stage colors, 2 Contrast, 3 Fonts | [brand.md](specs/brand.md) |
| 4 One command | [sample-data.md](specs/sample-data.md) |
| 5 The funnel is cumulative | [dashboard.md](specs/dashboard.md) |
| 6 Reopening a won or lost deal, 8 The lost reason comes after the move, 9 Probability on closed deals, 10 Stage changes are not activities, 14 Creating a deal at Won or Lost | [deals.md](specs/deals.md) |
| 7 Board size | [pipeline.md](specs/pipeline.md) |
| 11 A contact's timeline follows the main contact | [contacts.md](specs/contacts.md) |
| 12 Search and sort happen in the browser, 13 Currency, 15 Today, 16 Dark mode | [general.md](specs/general.md) |

### Requirements

Each requirement has an ID so plans, code and tests can point to it: G (general), O (organizations), C (contacts), D (deals), P (pipeline), A (activities), H (dashboard) and S (sample data and commands).

## Ready to grow

- Business rules sit in a service layer and the database is reached only through SQLAlchemy Core and Alembic migrations, so moving to Postgres on Supabase changes the connection, not the code.
- Each table has room for an `owner_id` or `created_by` without changing existing columns.
- Stages are data served by `/api/meta`, so making them editable doesn't touch the screens.
- The API has no assumption of a single user beyond having no sign-in.

## Not in the product

Sign-in, user accounts or several users; a record of who did what; use from beyond the computer it runs on; following the device's light or dark setting; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; undo; bulk edits; filters on the Won and Lost columns.
