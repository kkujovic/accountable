# Spec: Running and deploying

Where Accountable runs, its settings, which database it uses, and how it's deployed to Render. Part of [the spec](../spec.md).

## Decisions

Concern 20. **Supabase's Data API can't reach the tables.** Supabase serves every table in the `public` schema through its Data API to anyone holding the publishable key, and the browser holds that key. So row level security is switched on for every table Accountable creates in Postgres, with no policies: the Data API sees nothing, and the backend, which connects as the database owner through `DATABASE_URL`, is not affected. The migrations do this, so a new table can't be missed. On SQLite they skip it.

Concern 21. **The team's data is never touched by a local command.** Only `npm start` and Render reach Supabase. `npm run dev`, `npm run dev:test`, `npm run seed` and the tests always use a local SQLite file, whatever the shell or `.env` holds, so nobody resets or changes the team's shared data by accident. A new Supabase database gets the sample data on the shared app's first start (S1).

## Requirements

- **R1** The shared app's three settings, `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, live in `.env` at the repo root, which git ignores. `.env.example` lists them with no values. The backend never reads `.env` itself: `npm start` reads it and hands the settings over, a value set in the shell winning over `.env`. On Render they are entered in Render's dashboard. No secret is written in the repo, and the browser never receives `DATABASE_URL`.
- **R2** Two copies of the app, decided by the backend's environment alone. The **local copy** runs in test mode (U12): the SQLite file at `data/accountable.db` (or the `ACCOUNTABLE_DB` path) with the backend's stand-in for Supabase Auth, ignoring the three settings. The **shared app** runs outside test mode: Postgres on Supabase at `DATABASE_URL`, with Supabase Auth. Both go through the same SQLAlchemy Core code and the same Alembic migrations.
- **R3** Outside test mode, the backend won't start without all three settings, and names the ones missing. It never falls back to SQLite. Signing in to the shared app needs an internet connection; the local copy doesn't.
- **R4** Built for production, one FastAPI server answers everything: the API under `/api`, and the built frontend for every other path, with the app's `index.html` for any address the frontend handles. An unknown `/api` path is a JSON 404. Migrations run when the server starts, and a new database gets the sample data (S1).
- **R5** `npm start` builds the frontend and runs that one server on this computer at `http://localhost:8000`, as Render runs it, against Supabase with the settings from `.env` (R1). Without all three it refuses to start and names the ones missing.
- **R6** `render.yaml` at the repo root describes one web service on Render's free plan: how it's built and started, `GET /api/health` as its health check, and the three settings declared without values, to be entered in Render. The app answers at its `onrender.com` address over HTTPS.
- **R7** Render's free plan stops the service after a spell with no requests, and the first request after that waits while it starts again (about a minute). That is accepted. The data is unaffected, as it lives in Supabase.
- **R8** The API serves the app's own pages only: it sends no CORS headers, so other sites' pages can't call it from a browser. Its protection is the token (U5), wherever it runs, so it no longer checks the address a request was sent to.
- **R9** The tests never use the shared app's settings: they use their own SQLite files and test mode (U12), whatever the shell or `.env` holds, and CI needs no secrets.
- **R10** The Supabase project has its own sign-up switched off ("Allow new users to sign up" off, "Confirm email" on), so the only people who can sign in are those added in Supabase's dashboard (Concern 17). The backend lets in anyone with a valid token from the project, and the browser is given the publishable key, so with sign-up left on, as Supabase leaves it by default, anyone could make an account through Supabase's API and use the app. Setting up the project includes this step, and `.env.example` and `docs/STATUS.md` say so.
