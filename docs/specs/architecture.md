# Spec: Architecture

How the app is built: its parts, libraries, database and API conventions. Each area file has its own tables and routes. Part of [the spec](../spec.md).

## Architecture

```
Chrome ──► Vite dev server (React, :5173) ──/api proxy──► FastAPI (:8000) ──► SQLite (data/accountable.db)
```

- **Frontend** (`frontend/`): React, TypeScript, Vite. Talks only to the JSON API under `/api`. `build` and `typecheck` scripts are in `frontend/package.json`.
- **Backend** (`backend/`): FastAPI, SQLAlchemy Core, Alembic migrations (run at startup), Pydantic models for requests and responses.
- **Database**: one SQLite file, `data/accountable.db` (git-ignored). The `ACCOUNTABLE_DB` setting changes the path, so tests use their own file.
- The business rules (D8–D12, the delete rules, late, follow-ups due, dashboard figures) live in the backend's service layer, never in route handlers or the frontend. The frontend mirrors D8 and D9 on screen for feedback (D13) and for optimistic updates on the board (P6), but the server decides.
- After any change, the frontend refetches everything the change could affect.
- Dark mode is the frontend's alone: no API or database change. Every color is a token, defined in one place with a light and a dark value, and components don't set colors of their own.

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
| Tests | Vitest and Testing Library; pytest; Playwright Test with `channel: "chrome"` |

## Data model

Every table has an integer `id` primary key and `created_at` / `updated_at` timestamps (UTC). Names are chosen to carry over to Postgres on Supabase. Foreign keys are switched on in SQLite.

The tables are in the area files: `organizations` in [organizations](organizations.md), `contacts` in [contacts](contacts.md), `deals` and `stage_changes` in [deals](deals.md), `activities` in [activities](activities.md).

Indexes on every foreign key, on `deals(stage, position)`, on `activities(follow_up_date)` and on `activities(occurred_at)`.

## API

All under `/api`, JSON in and out. Money is integer cents, dates are `YYYY-MM-DD`, times are ISO 8601 in UTC. Errors use FastAPI's standard shape with a 4xx status. Unknown fields in a request are refused.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Says the server is up |
| `GET /meta` | Stages (key, label, order, probability, open or closed), contact statuses, activity types |
