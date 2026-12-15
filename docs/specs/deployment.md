# Spec: Running and deploying

Where Accountable runs, its settings, which database it uses, and how it's deployed to Render. Part of [the spec](../spec.md).

## Decisions

Concern 20. **Supabase's Data API can't reach the tables.** Supabase serves every table in the `public` schema through its Data API to anyone holding the publishable key, and the browser holds that key. So row level security is switched on for every table Accountable creates in Postgres, with no policies: the Data API sees nothing, and the backend, which connects as the database owner through `DATABASE_URL`, is not affected. The migrations do this, so a new table can't be missed. On SQLite they skip it.

Concern 21. **One shared database, one reset.** With `DATABASE_URL` set, `npm run seed` resets the team's shared data in Supabase, for everyone. Its prompt says so (S1).

## Requirements

- **R1** The settings live in `.env` at the repo root, which git ignores: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. `.env.example` lists them with no values. On Render they are entered in Render's dashboard. No secret is written in the repo, and the browser never receives `DATABASE_URL`.
- **R2** With `DATABASE_URL` unset, the app uses the local SQLite file (`data/accountable.db`, or the `ACCOUNTABLE_DB` path). With it set, it uses that Postgres database on Supabase. Both go through the same SQLAlchemy Core code and the same Alembic migrations.
- **R3** Outside test mode, the backend won't start without `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and says which setting is missing. Signing in needs an internet connection; the local SQLite data does not.
- **R4** Built for production, one FastAPI server answers everything: the API under `/api`, and the built frontend for every other path, with the app's `index.html` for any address the frontend handles. An unknown `/api` path is a JSON 404. Migrations run when the server starts, and a new database gets the sample data (S1).
- **R5** `npm start` builds the frontend and runs that one server on this computer at `http://localhost:8000`, as Render runs it, using the settings in `.env`.
- **R6** `render.yaml` at the repo root describes one web service on Render's free plan: how it's built and started, `GET /api/health` as its health check, and the three settings declared without values, to be entered in Render. The app answers at its `onrender.com` address over HTTPS.
- **R7** Render's free plan stops the service after a spell with no requests, and the first request after that waits while it starts again (about a minute). That is accepted. The data is unaffected, as it lives in Supabase.
- **R8** The API serves the app's own pages only: it sends no CORS headers, so other sites' pages can't call it from a browser. Its protection is the token (U5), wherever it runs, so it no longer checks the address a request was sent to.
- **R9** The tests never use `.env`'s database or Supabase settings: they use their own SQLite files and test mode (U12), with or without `.env`, and CI needs no secrets.
