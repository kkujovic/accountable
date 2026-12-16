# Spec: Accountable

What the product is and does today, in summary, with an index of the area files that hold the detail. A change that alters what the product does updates this file and the area files it affects to match.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a sales CRM that a small team shares on the web: everyone signs in and works on the same records, and each record shows who added it. It does the everyday CRM essentials well, and is meant to feel sharp, modern and professional, and to be a pleasure to use.

It has five sections, reached from a sidebar, with a top bar on every page holding a search box that finds any organization, contact or deal, and a menu under your initials for the theme (light, dark or system) and signing out:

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

The sales team of a B2B software company, a handful of people, every day, each in Chrome on their own computer. Everyone can do everything: there are no roles. People are added to the team in Supabase's dashboard, with Supabase's own sign-up switched off. No other systems are involved.

### What matters most

1. **Polish:** it looks stunning in a demo, above all the dashboard and the pipeline.
2. **A clean foundation:** the code and the data model are ready to grow into the Business OS without a rewrite.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, on a local SQLite file with a stand-in for sign-in, and never reaches Supabase. Only the shared app (`npm start` and Render) uses Postgres on Supabase and Supabase sign-in, and it needs all three of its settings. Neither the local copy nor the tests need the internet.
- The team uses it on Render's free plan as one web service, with the data in Postgres on Supabase and sign-in through Supabase Auth.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One documented command resets the local copy's data to the sample data. No command resets the shared data in Supabase.
- It's built and checked for Google Chrome on a desktop or laptop.

## Index

The detail lives in one file per area in `docs/specs/`. Read this file first, then only the area files a change touches.

| Area | File | Holds |
| --- | --- | --- |
| General | [general.md](specs/general.md) | G1–G12, Concerns 12, 13, 15 and 16, `GET /summary`, the app frame and top bar, tables, record pages, forms and dialogs |
| Accounts | [accounts.md](specs/accounts.md) | U1–U12, Concerns 17 and 18, the `users` table and who added and changed each record, `GET /config` and `GET /me`, the sign-in screen and the user menu |
| Search | [search.md](specs/search.md) | F1–F7, Concern 19, `GET /search` and the search box in the top bar |
| Organizations | [organizations.md](specs/organizations.md) | O1–O4, the `organizations` table and its routes |
| Contacts | [contacts.md](specs/contacts.md) | C1–C6, Concern 11, the `contacts` table and its routes |
| Deals | [deals.md](specs/deals.md) | D1–D13, Concerns 6, 8, 9, 10 and 14, the `deals` and `stage_changes` tables and their routes |
| Pipeline | [pipeline.md](specs/pipeline.md) | P1–P10, Concern 7, the move and pipeline routes and the board screen |
| Activities | [activities.md](specs/activities.md) | A1–A4, the `activities` table and its routes |
| Dashboard | [dashboard.md](specs/dashboard.md) | H1–H8, Concern 5, `GET /dashboard` and the dashboard screen |
| Sample data and commands | [sample-data.md](specs/sample-data.md) | S1–S8, Concern 4, `POST /test/reset` and the sign-in stand-in's routes |
| Running and deploying | [deployment.md](specs/deployment.md) | R1–R10, Concerns 20 and 21, the settings, Supabase's sign-up switched off, the local copy on SQLite and the shared app on Supabase, the built app and Render |
| Architecture | [architecture.md](specs/architecture.md) | The parts of the app, libraries, data model and API conventions, `GET /health` and `GET /meta` |
| Brand | [brand.md](specs/brand.md) | Concerns 1–3, the mockup, fonts, colors and visual rules |
| Testing | [testing.md](specs/testing.md) | The test suites and acceptance criteria 1–12 |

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
| 12 The tables' search and sort happen in the browser, 13 Currency, 15 Today, 16 The theme | [general.md](specs/general.md) |
| 17 Sign-in belongs to Supabase Auth, 18 People come from the token | [accounts.md](specs/accounts.md) |
| 19 The top bar's search runs on the server | [search.md](specs/search.md) |
| 20 Supabase's Data API can't reach the tables, 21 The team's data is never touched by a local command | [deployment.md](specs/deployment.md) |

### Requirements

Each requirement has an ID so plans, code and tests can point to it: G (general), U (accounts), F (search), O (organizations), C (contacts), D (deals), P (pipeline), A (activities), H (dashboard), S (sample data and commands) and R (running and deploying).

## Ready to grow

- Business rules sit in a service layer and the database is reached only through SQLAlchemy Core and Alembic migrations, so the same code runs on SQLite and on Postgres on Supabase.
- The person making each request reaches the service layer from the token, so roles and permissions can be added there later without changing the routes.
- Each record knows who added it and who last changed it; an owner, distinct from who added it, can be added as a column of its own.
- Stages are data served by `/api/meta`, so making them editable doesn't touch the screens.

## Not in the product

Roles and permissions; a sign-up page, signing in with Google or a magic link, or a password reset; adding people, or changing a name or password, from inside the app; a history of every change (only who added a record and who last changed it); who moved a deal between stages; live updates of other people's changes without a refetch; moving the data in a local SQLite file to Supabase; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; undo; bulk edits; filters on the Won and Lost columns.
