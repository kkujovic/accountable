# Spec: Architecture

How the app is built: its parts, libraries, database and API conventions. Each area file has its own tables and routes. Part of [the spec](../spec.md).

## Architecture

In development (`npm run dev`; `npm run dev:sqlite` uses the SQLite file whatever `.env` says):

```
Chrome ──► Vite dev server (React, :5173) ──/api proxy──► FastAPI (:8000) ──► SQLite (data/accountable.db)
   │                                                          │              or Postgres on Supabase (DATABASE_URL)
   └──────────── sign-in ──► Supabase Auth ◄── its public keys ┘
```

Built (`npm start`) and on Render:

```
Chrome ──► FastAPI (:8000, or the onrender.com address) ──► Postgres on Supabase
   │          serves the built frontend and /api
   └──── sign-in ──► Supabase Auth
```

In test mode the backend stands in for Supabase Auth (U12) and the database is always a SQLite file.

- **Frontend** (`frontend/`): React, TypeScript, Vite. Talks to the JSON API under `/api`, sending the access token with every request, and to Supabase Auth to sign in, renew the token and sign out. It gets the Supabase URL and publishable key from `GET /api/config`, so one build works anywhere. `build` and `typecheck` scripts are in `frontend/package.json`.
- **Backend** (`backend/`): FastAPI, SQLAlchemy Core, Alembic migrations (run at startup), Pydantic models for requests and responses. One dependency checks the token on every route (U5) and gives the person to the service layer, which records them on the rows it writes (U7). Built for production, it also serves the frontend (R4).
- **Database**: Postgres on Supabase when `DATABASE_URL` is set, otherwise one SQLite file, `data/accountable.db` (git-ignored), whose path the `ACCOUNTABLE_DB` setting changes. Tests always use their own SQLite files (R9). See [Running and deploying](deployment.md).
- The business rules (D8–D12, the delete rules, late, follow-ups due, dashboard figures) live in the backend's service layer, never in route handlers or the frontend. The frontend mirrors D8 and D9 on screen for feedback (D13) and for optimistic updates on the board (P6), but the server decides.
- After any change, the frontend refetches everything the change could affect.
- The theme is the frontend's alone: no API or database change. Every color is a token, defined in one place with a light and a dark value, and components don't set colors of their own.

## Libraries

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
| Signing in with Supabase Auth (browser) | `@supabase/supabase-js`, its `auth` only |
| The Postgres driver | psycopg 3 (`psycopg[binary]`) |
| Checking tokens (backend) | PyJWT with its `crypto` extra, which fetches and caches Supabase's published keys |
| Reading the settings file (backend) | python-dotenv |
| User menu | Radix UI Dropdown Menu |
| Search box in the top bar | cmdk, as for the searchable selects |
| Tests | Vitest and Testing Library; pytest; Playwright Test with `channel: "chrome"` |

## Data model

Every table has an integer `id` primary key and `created_at` / `updated_at` timestamps (UTC), except `users`, whose key is the person's Supabase id. The same schema runs on SQLite and on Postgres on Supabase, and the migrations work on both. Foreign keys are switched on in SQLite. On Postgres every table has row level security switched on with no policies (Concern 20).

The tables are in the area files: `organizations` in [organizations](organizations.md), `contacts` in [contacts](contacts.md), `deals` and `stage_changes` in [deals](deals.md), `activities` in [activities](activities.md), and `users`, with the `created_by` and `updated_by` columns on the four record tables, in [accounts](accounts.md).

Indexes on every foreign key (`created_by` and `updated_by` included), on `deals(stage, position)`, on `activities(follow_up_date)` and on `activities(occurred_at)`.

## API

All under `/api`, JSON in and out. Every route needs a valid token (U5) except `GET /health`, `GET /config` and the test-only routes under `/test`, which exist only in test mode; without one the answer is 401. Each request carries the browser's local date for "today" (Concern 15). Money is integer cents, dates are `YYYY-MM-DD`, times are ISO 8601 in UTC. Errors use FastAPI's standard shape with a 4xx status. Unknown fields in a request are refused.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Says the server is up. No token needed: Render's health check uses it |
| `GET /meta` | Stages (key, label, order, probability, open or closed), contact statuses, activity types |
