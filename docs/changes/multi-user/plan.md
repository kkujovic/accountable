# Plan: sign-in, search and a user menu

Builds `docs/changes/multi-user/intent.md`. The requirements are already in the spec: `docs/spec.md`, and in `docs/specs/` the files accounts (U1–U12, Concerns 17 and 18), search (F1–F7, Concern 19), deployment (R1–R9, Concerns 20 and 21), sample-data (S1, S5–S8), general (G1, G10–G12, Concerns 15 and 16), architecture and testing (acceptance criteria 1, 7 and 9–12).

## Files that change

The work is split into nine parts. Each file belongs to exactly one part, so each part can go to a different agent and no two agents ever edit the same file. A part that needs a change in another part's file asks that part's owner for it; the plan lists every change of that kind under the owner.

The **lead** owns the few files that join the parts together (`main.py`, `App.tsx`, `AppShell.tsx`) and the docs. At the end of each phase the lead wires in what the parts delivered, runs the checks and updates the docs.

Paths starting `accountable/` are under `backend/`. Paths starting `src/` are under `frontend/`.

### What the parts agree on

The parts work in parallel against these shapes, fixed before Phase 1 starts. A part that needs to change one asks the lead first.

| Contract | Shape |
| --- | --- |
| A person in API responses | `{ "id": "<uuid>", "name": "Ana Ruiz", "initials": "AR" }`, or `null` when no one is recorded |
| Records | Every organization, contact, deal and activity in every response gains `created_by` and `updated_by`, each a person or `null` |
| `GET /api/config` | `{ "supabase_url": "...", "supabase_publishable_key": "..." }`. In test mode `supabase_url` is the relative path `/api/test/auth`, which the browser makes absolute |
| `GET /api/me` | `{ "id", "email", "name", "initials" }` |
| `GET /api/search?q=` | `{ "organizations": [{ "id", "name", "industry" }], "contacts": [{ "id", "name", "organization_name" }], "deals": [{ "id", "name", "organization_name", "stage" }] }`, each list at most 5 long |
| Request headers | `Authorization: Bearer <access token>` and `X-Local-Date: YYYY-MM-DD` (the browser's local date, Concern 15) on every API request |
| The person in the backend | `auth.Person(id, email, display_name)`, given to routes by the dependency `CurrentPerson`. Every service function that writes takes it as `actor` |
| Test people (U12) | Three, all with the password `test-password`: Riley Tester (`riley@test.local`), Sam Second (`sam@test.local`) and one with no display name (`nameless@test.local`, shown as nameless@test.local, initials N). They exist only in test mode |
| Theme | `src/lib/theme.ts` keeps `useTheme()` returning the mode on screen, `"light"` or `"dark"`, so the toaster in `App.tsx` doesn't change. The choice is a new `useThemeChoice()`: `"light"`, `"dark"` or `"system"` |

### New dependencies

The intent allows none unless the plan makes the case. Each of these replaces a protocol or a driver we would otherwise have to write ourselves:

| Package | Part | Why |
| --- | --- | --- |
| `psycopg[binary]` (backend) | Backend data | SQLAlchemy needs a driver to reach Postgres. psycopg 3 is the one SQLAlchemy recommends, and the binary build needs no compiler on Render. |
| `PyJWT[crypto]` (backend) | Backend data (added to `pyproject.toml` for Backend sign-in) | Checks the token's signature, expiry, audience and issuer, and its `PyJWKClient` fetches and caches Supabase's published keys. `crypto` brings `cryptography` for ES256. It also signs the test stand-in's tokens. Writing JWT checks by hand is how security bugs happen. |
| `@supabase/supabase-js` (frontend) | Frontend sign-in | Supabase's own client: sign-in, keeping the session across reloads, renewing the token before it runs out (U3) and signing out. We use only its `auth`. |

### Part 1: Backend data

The database, the settings and "today". Phase 1.

| File | Change |
| --- | --- |
| `pyproject.toml`, `uv.lock` | The two backend dependencies above |
| `accountable/config.py` | `Settings` gains `database_url` (from `DATABASE_URL`, `postgresql://` rewritten to `postgresql+psycopg://`), `supabase_url`, `supabase_publishable_key` and `is_postgres`. It never reads `.env` (R1). `from_env()` decides the copy from the environment alone (R2): in test mode, `Settings.local()`, the SQLite file at `ACCOUNTABLE_DB` with the three shared settings ignored (R9); otherwise the shared app, which needs all three and never falls back to SQLite, stopping the start with a message naming the missing ones (R3). It takes the environment as an argument, so tests never touch the real one |
| `accountable/db.py` | `make_engine` for both databases: SQLite keeps its pragmas and also registers Python's `str.lower` as its `lower()` function on every connection (search, Concern 19); Postgres gets `pool_pre_ping` and a small pool for Supabase's session pooler |
| `accountable/schema.py` | The `users` table; `created_by` and `updated_by` on `organizations`, `contacts`, `deals` and `activities`, with their indexes |
| `migrations/versions/0002_accounts.py` | New. Creates `users`, adds the eight columns and indexes without rebuilding any table, and on Postgres switches on row level security for every table, the ones from `0001` and `alembic_version` included (Concern 20) |
| `migrations/env.py` | Offline mode, so a test can render the migrations as Postgres SQL without a database |
| `accountable/migrate.py` | `drop_everything` also drops `users` |
| `accountable/clock.py` | `today()` uses the request's local date when one is set and it's within a day of the server's date (Concern 15) |
| `accountable/local_date.py` | New. A small ASGI middleware that reads `X-Local-Date` and sets it for the request |
| `accountable/seed/sample_data.py` | The sample team (S6): three people with fixed UUIDs, made-up names and `example.com` emails, and who added and last changed each record |
| `accountable/seed/loader.py` | Writes the sample team and `created_by` / `updated_by`. `clear()` leaves `users` alone apart from the sample team (S1) |
| `accountable/seed/__main__.py` | Resets the local copy's SQLite file only (`Settings.local()`), after the local prompt, and refuses when `DATABASE_URL` is set (S1, Concern 21) |
| `tests/test_settings.py` | New |
| `tests/test_migrations.py` | New |
| `tests/test_today.py` | New |
| `tests/test_schema.py`, `tests/test_seed.py` | Extended |

### Part 2: Backend sign-in and people

Checking tokens, the `users` table, who added and changed each record, the test stand-in. Phase 1.

| File | Change |
| --- | --- |
| `accountable/auth.py` | New. `TokenVerifier`: Supabase's keys from `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` through a cached `PyJWKClient`, plus, only in test mode, the stand-in's key; checks signature, expiry, `aud == "authenticated"` and the issuer. `Person`, and the `CurrentPerson` dependency that refuses with 401 and otherwise keeps the `users` row up to date (U11, Concern 18) with an insert-or-update that both SQLite and Postgres support |
| `accountable/auth_stand_in.py` | New. The test people, the stand-in's signing key (made at start, in memory) and the token it issues |
| `accountable/services/people.py` | New. Upserting a person, a person's name and initials (U6), and the `users` join every record query uses |
| `accountable/models/people.py` | New. `PersonOut`, `MeOut`, `ConfigOut` |
| `accountable/routers/accounts.py` | New. `GET /config` (no token) and `GET /me` |
| `accountable/routers/testing.py` | Adds the stand-in's routes under `/test/auth/auth/v1/`: `token?grant_type=password`, `token?grant_type=refresh_token`, `user`, `logout` and `.well-known/jwks.json`, answering in the shapes supabase-js expects |
| `accountable/services/organizations.py`, `contacts.py`, `deals.py`, `pipeline.py`, `activities.py` | Write paths take `actor` and set `created_by` / `updated_by` (U7): won deals set the contact's `updated_by` (D10), a move sets the deal's; renumbering (P3) and links cleared on delete (O4, C6) don't. Read paths return both people |
| `accountable/services/timeline.py`, `dashboard.py` | Activities carry who logged them (U8) |
| `accountable/models/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `timeline.py`, `dashboard.py`, `pipeline.py` | `created_by` and `updated_by` on the response models. The request models keep refusing unknown fields, so a request can't set them |
| `accountable/routers/organizations.py`, `contacts.py`, `deals.py`, `pipeline.py`, `activities.py` | Pass `CurrentPerson` to the writes |
| `tests/conftest.py` | A signing key made once per session, a `sign_token()` helper, a client that sends a valid token by default and a second person for "last changed by" tests, and `create_app` given the test key |
| `tests/test_hosts.py` | Deleted, with the host check it covered (R8) |
| `tests/test_auth.py`, `test_people.py`, `test_who_changed.py`, `test_stand_in.py`, `test_accounts_routes.py`, `test_no_cors.py` | New |
| Existing backend tests that assert whole records | Updated only where a record now carries `created_by` / `updated_by` |

For the lead, in `accountable/main.py` (Phase 1): drop `TrustedHostMiddleware` (R8); add the `local_date` middleware; put `CurrentPerson` on every `/api` router except health, config and the test routes; include `accounts.router`; let `create_app` take a `TokenVerifier` for tests.

### Part 3: Backend search

Phase 2.

| File | Change |
| --- | --- |
| `accountable/services/search.py` | New. Trims `q`, lowercases it in Python and escapes `%`, `_` and `\`; matches `lower(name)` with `LIKE … ESCAPE '\'` (contacts on first name, last name and `first || ' ' || last`). Orders each group by "starts with" first (for a contact, the first name, last name or full name starts with it), then by `lower(name)` in code-point order (`COLLATE "C"` on Postgres, SQLite's default on SQLite), and takes 5 |
| `accountable/models/search.py` | New. The response shape above, `q` 1 to 100 characters after trimming |
| `accountable/routers/search.py` | New. `GET /search` |
| `tests/test_search.py` | New |

For the lead, in `main.py` (Phase 2): include `search.router`.

### Part 4: Run and deploy

The commands, the built app and Render. `dev:test` in Phase 1, the rest in Phase 4.

| File | Change |
| --- | --- |
| `package.json` | `dev` and `dev:test` run `scripts/dev.mjs` (S5, S7); `start` runs `scripts/start.mjs` (R5). `seed` stays as it is |
| `scripts/dev.mjs` | Replaces the old dev script. The local copy: the API in test mode on `data/accountable.db` (or, with `--test`, a fresh `data/ui.db` and no Chrome), with the three shared settings taken out of its environment, and the app, on ports 8000 and 5173. Sets the variables in Node, so it works on Windows |
| `scripts/start.mjs` | New. Reads the three settings from the shell or `.env` (R1), refuses without all three, builds the frontend, then runs uvicorn on port 8000 |
| `accountable/frontend_files.py` | New. `mount_frontend(app, dist_dir)`: serves `frontend/dist` when it exists; any path outside `/api` that isn't a file gets `index.html`; an unknown `/api` path stays a JSON 404 (R4) |
| `tests/test_frontend_files.py` | New, against a small `dist` made in `tmp_path` |
| `render.yaml` | New. One web service, free plan, Python runtime: build `pip install uv && uv sync --frozen && npm ci && npm -w frontend run build`; start `uv run uvicorn accountable.main:app --host 0.0.0.0 --port $PORT`; health check `/api/health`; `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` with `sync: false`; `NODE_VERSION` and `PYTHON_VERSION` pinned (R6) |
| `.env.example` | New. The three settings with no values, and comments that `DATABASE_URL` is Supabase's session pooler address and that Supabase's sign-up must be switched off (R10) |
| `.claude/agents/ui-check.md` | Starts from `npm run dev:test` and signs in as Riley Tester (S7, U12) |

For the lead, in `main.py` (Phase 4): call `mount_frontend` after the API routes.

### Part 5: Frontend sign-in

Phase 1.

| File | Change |
| --- | --- |
| `frontend/package.json`, `package-lock.json` | `@supabase/supabase-js`. The lockfile belongs to this part; Part 4's script changes don't touch it |
| `src/lib/auth.ts` | New. Loads `/api/config`, makes the Supabase client (persisted session, quiet refresh), `signIn`, `signOut`, `currentAccessToken()`, and `onRefused()` for a 401. Turns Supabase's errors into the two messages in U2. Takes the client factory as an argument so tests can pass a stand-in |
| `src/lib/AuthProvider.tsx` | New. The session in React; `signOut()` ends the session and clears the query cache (U4) |
| `src/lib/api.ts` | Sends the token and `X-Local-Date`. A 401 signs out locally, which shows the sign-in screen at the same address (U3) |
| `src/components/auth/AuthGate.tsx` | New. Signed out: the sign-in screen and nothing fetched. Signed in: the app, at the address asked for (U1) |
| `src/pages/SignInPage.tsx` | New. The screen in accounts.md |
| `src/test/fakeAuth.ts` | New. The Supabase stand-in for unit tests |
| `src/test/setup.ts`, `src/test/render.tsx` | Render signed in by default |
| `src/lib/auth.test.ts`, `src/lib/api.test.ts`, `src/components/auth/AuthGate.test.tsx`, `src/pages/SignInPage.test.tsx` | New, or extended |
| `playwright.config.ts` | A `setup` project that signs in once and the others reuse its storage state; a signed-out project for sc10 |
| `e2e/auth.setup.ts` | New. Signs in as Riley Tester through the sign-in screen |
| `e2e/fixtures.ts`, `e2e/helpers.ts` | `signInAs(page, person)` for tests that need a second person or a signed-out start |
| `e2e/sc1-start.spec.ts` | Starts signed out, signs in, lands on the dashboard |
| `e2e/sc10-sign-in.spec.ts` | New |
| `e2e/smoke.spec.ts` | Every route signed in, and the sign-in screen signed out |

For the lead, in `src/App.tsx` (Phase 1): wrap the router in `AuthProvider` and `AuthGate`.

### Part 6: Frontend, who added it

Phase 1, once Part 2's response shape is in.

| File | Change |
| --- | --- |
| `src/lib/types.ts` | `Person`; `created_by` and `updated_by` on the four record types |
| `src/components/ui/PersonBadge.tsx` | New. The initials badge in 20px and 32px, in the team badge colors, with the name in a tooltip and for screen readers |
| `src/components/layout/RecordHeader.tsx`, `RecordParts.tsx` | "Added by" and "Last changed by" (U8), "Added before sign-in" when no one is recorded |
| `src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | Pass the people to the header |
| `src/components/timeline/ActivityEntry.tsx`, `src/components/dashboard/RecentActivity.tsx` | The badge at the end of the meta line |
| `src/test/fixtures.ts`, `recordFixtures.ts`, `dashboardData.ts` | People on the fixtures |
| `src/styles/index.css` | The team badge color tokens from the brand, light and dark |
| `src/components/ui/PersonBadge.test.tsx` | New |
| `src/components/layout/RecordParts.test.tsx`, `src/components/timeline/Timeline.test.tsx`, `src/pages/*Page.test.tsx` (the three record pages, the dashboard) | Extended |
| `e2e/sc11-who-added.spec.ts` | New |

### Part 7: Frontend search

Phase 2.

| File | Change |
| --- | --- |
| `src/api/search.ts` | New. The query, keyed by the trimmed search, with the previous results kept while the next arrive (F7), 150 ms after the last key |
| `src/components/search/GlobalSearch.tsx` | New. cmdk with its own filtering off, in a popover under the box: grouped results, the matched part in semibold, the second lines, keys and clicks (F1–F6), and a live region that says how many results there are |
| `src/components/search/highlight.ts` | New. Splits a name into the matched and unmatched parts, ignoring case |
| `src/components/layout/TopBar.tsx` | New. The bar in general.md: the search box on the left and a `menu` slot on the right |
| `src/components/search/GlobalSearch.test.tsx`, `highlight.test.ts` | New |
| `e2e/sc12-search.spec.ts` | New |
| `e2e/helpers.ts` | Not touched: sc12 keeps its own helpers in the spec file |

For the lead, in `src/components/layout/AppShell.tsx` (Phase 2): the top bar above the page.

### Part 8: Frontend user menu and theme

Phase 3.

| File | Change |
| --- | --- |
| `src/lib/theme.ts` | Light, Dark and System. System follows `prefers-color-scheme` and changes with it, without a reload (G11, Concern 16) |
| `frontend/index.html` | The inline script resolves System before the first paint (G12). A stored `"dark"` still opens Dark |
| `src/api/me.ts` | New. `GET /me` |
| `src/components/layout/UserMenu.tsx` | New. Radix Dropdown Menu: the 32px badge, name and email, the Theme radio group as a segmented control with Sun, Moon and Monitor, and "Sign out" (U9) |
| `src/components/layout/Sidebar.tsx` | The dark mode switch comes out |
| `src/components/layout/ThemeSwitch.tsx`, `ThemeSwitch.test.tsx` | Deleted |
| `src/lib/theme.test.ts` | Rewritten |
| `src/components/layout/UserMenu.test.tsx` | New |
| `e2e/sc9-dark-mode.spec.ts` | Rewritten for the menu and System |
| `e2e/sc7-look.spec.ts` | Adds the sign-in screen, the open search list and the open menu, in both modes |

For the lead, in `AppShell.tsx` (Phase 3): `<UserMenu />` in the top bar's `menu` slot.

### The lead

| File | Change |
| --- | --- |
| `accountable/main.py`, `src/App.tsx`, `src/components/layout/AppShell.tsx` | The wiring listed under each part |
| `docs/specs/accounts.md`, `docs/specs/architecture.md` | U5 and the API section also exempt the test-only routes under `/test`, which exist only in test mode (the stand-in can't ask for a token it hands out). Architecture's library row for sign-in, the driver and token checks names the packages above |
| `docs/specs/*.md`, `docs/spec.md` | Anything else the build settles differently |
| `docs/STATUS.md` | How to set up `.env`, `npm run dev:test`, `npm start` and Render, and what was built |

## Order of work

Each phase ends with the lead's wiring, `npm run check:quick` passing and a line in `docs/STATUS.md`; Phases 1 to 3 also end with their end-to-end tests passing. Within a phase, the parts named together run in parallel.

**Phase 1: sign-in and the database.**
1. Part 1 alone: settings, `.env`, the database choice, `clock.py` and `local_date.py`, migration `0002`, the sample team and the seed prompts. Its tests, including a database at `0001` with data upgraded to head, and the migrations rendered as Postgres SQL. Nothing requires a token yet.
2. Parts 2 and 5 in parallel, against the contracts. Part 2: token checks, the stand-in, `/config`, `/me`, `actor` through every write, and `conftest.py`. Part 5: auth, the API client, the gate and the sign-in screen, unit tests with the fake. Part 4 writes `dev:test`.
3. The lead wires `main.py` and `App.tsx`. Part 5 adds the Playwright setup, sc1, sc10 (without the sign-out steps) and smoke. Every existing end-to-end test must pass signed in, unchanged.
4. Part 6: who added it on screen and sc11.
5. By hand: point `.env` at Supabase, switch off Supabase's sign-up (R10), run `npm start` and sign in with a real account. Check that `0002` ran, a new record shows the real person, a request to Supabase's Data API with the publishable key reads nothing from any table (Concern 20), and a sign-up through Supabase's API is refused. Check that `npm run seed` refuses while `DATABASE_URL` is set.

**Phase 2: search.**
1. Parts 3 and 7 in parallel, against the contract.
2. The lead wires the router and the top bar.
3. Part 7 writes sc12. Check against Supabase by hand that the same searches give the same results as on SQLite, an accented name included.

**Phase 3: the user menu.**
1. Part 8: theme choice with System, the inline script, the menu, the switch removed.
2. The lead puts the menu in the top bar.
3. Part 8 rewrites sc9 and extends sc7; Part 5 adds the sign-out steps to sc10.
4. ui-check, from `npm run dev:test`, over every page and the sign-in screen, in Light, Dark and System.

**Phase 4: deploy and finish.**
1. Part 4: `frontend_files.py`, `npm start`, `render.yaml`, `.env.example`, ui-check's instructions. The lead mounts the frontend.
2. By hand: `npm start` with `.env` pointing at Supabase, sign in at `http://localhost:8000`, and use it (success criterion 6). Then create the Render service from `render.yaml`, enter the three settings and open the `onrender.com` address.
3. `npm run check` passes with and without `.env` present, and with the network off (success criterion 1). Check every unit test's time with `uv run pytest --durations=10` and Vitest's report: none over a second.
4. The lead updates `docs/STATUS.md` and any area file the build changed.

Review and `docs/IMPROVE.md` follow at Deploy. Acceptance criterion 8, the walk-through by hand, follows that.

## Risks

| Risk | What we do about it |
| --- | --- |
| The tests can't run against Postgres (no Supabase, no internet, no secrets), so a migration or query that only fails there gets through. | A test renders every migration as Postgres SQL offline, and the search query compiles for Postgres in `test_search.py`. Phases 1, 2 and 4 each run the real thing against Supabase by hand. |
| Adding foreign key columns on SQLite makes Alembic rebuild the tables. With foreign keys on, dropping `organizations` sets every contact's and deal's organization to null in an existing local database. | `0002` adds the columns with `op.add_column`, which SQLite supports for a nullable column with a reference, and rebuilds nothing. `test_migrations.py` upgrades a database at `0001` with linked records and checks every link survives. |
| A Supabase project still on the legacy shared JWT secret publishes no keys, so no token would ever pass. | The backend checks only published keys (it holds no secret). `docs/STATUS.md` says to use asymmetric signing keys, Supabase's default for new projects. A failed key fetch is logged with the URL. |
| Fetching Supabase's keys on every request would be slow and need the internet in tests. | `PyJWKClient` caches the keys and refetches only for a key id it hasn't seen. Unit tests give the verifier a key made in the test, so nothing is fetched. |
| Supabase's direct database address is IPv6 only, and Render's free plan can't reach it; its transaction pooler breaks psycopg's prepared statements. | `DATABASE_URL` is the session pooler address, which `.env.example` and `docs/STATUS.md` say. |
| The stand-in drifts from what supabase-js sends and expects, so the end-to-end tests pass while real sign-in breaks. | The stand-in implements only the routes supabase-js calls, shaped from its source at the version installed. Phase 1 step 5 signs in against the real Supabase. |
| A local command or the end-to-end tests write to the team's database. | The backend never reads `.env`; test mode ignores the three shared settings, `scripts/dev.mjs` takes them out of the API's environment, and `npm run seed` refuses while `DATABASE_URL` is set. `test_settings.py` and `test_seed.py` check this. |
| Supabase's sign-up is on by default, and the browser holds the publishable key (from `/config`), so anyone could make an account and sign in. | Switching it off is a step in setting up the project (R10), in `.env.example` and `docs/STATUS.md`, and checked by hand in Phase 1, step 5. |
| Python's `lower()` and Postgres's differ on a few letters, so search results differ. | Python's on SQLite agrees with Postgres's on a UTF-8 database for every letter in Latin, Greek and Cyrillic. The one known difference (Turkish dotted İ) is accepted. Checked by hand in Phase 2. |
| Postgres orders names by its locale, ignoring spaces and punctuation, so the order differs from SQLite's. | Order by `COLLATE "C"` on Postgres, which is code-point order like SQLite's. |
| Every existing backend test now needs a token, and every frontend test a session. | `conftest.py` and `render.tsx` sign in by default, so existing tests change only where they assert whole records. |
| cmdk's input doesn't say whether the list is open, or announce the number of results (F6). | Set `aria-expanded` and `aria-controls` from the open state, and add a polite live region for the count. Tested with Testing Library's roles. |
| A slow answer to an older search replaces a newer one (F7). | Each search is its own query key, and only the current key's data is shown. A unit test holds the first reply back until after the second. |
| The first request after Render's free plan has slept takes about a minute, and Render's health check could restart the app while migrations run. | Accepted (R7). Migrations on an up-to-date database take well under a second. |
| Render's Python runtime and uv: the build command fails on the first deploy. | `render.yaml` installs uv with pip and pins Python and Node. Phase 4 deploys before the docs are finished, so a fix lands in the same change. |
| A sign-out leaves the last person's records in the browser. | `signOut()` clears the query cache, and sc10 checks that the back button after signing out shows the sign-in screen, not records. |
| Unit tests over a second on CI. | Keys are made once per test session, not per test; no test sleeps. Checked with `--durations` in Phase 4. |

### Choices this plan makes

- The test-only routes under `/api/test` need no token. They exist only in test mode, and the stand-in's sign-in can't ask for the token it hands out. The lead adds this to U5.
- Initials are worked out on the server only, and the API sends them. The frontend shows what it's given.
- "Last changed by" shows when `updated_at` is later than `created_at`, even if the same person made the change.
- Search waits 150 ms after the last key before it asks the server.
- `npm run dev:test` uses the same ports as `npm run dev`, so ui-check's address doesn't change; the two can't run at once.
- The theme choice stays in local storage under the same key, `accountable-theme`, now with `"system"` as a third value.

## Proof

`npm run check` passes, with and without `.env`, and with the network off. Both unit suites stay over 80% coverage, and no unit test takes a second or more.

### Backend unit tests (pytest)

| File | Tests |
| --- | --- |
| `test_settings.py` | In test mode, SQLite at the default path or `ACCOUNTABLE_DB`, with the shared settings ignored. Outside it, Postgres through psycopg and Supabase. Outside test mode, each missing setting stops the start and is named, and the server refuses SQLite. |
| `test_migrations.py` | A database at `0001` with linked records upgrades to head with every row and link kept, and both people columns null. The migrations rendered as Postgres SQL switch on row level security for every table, and the SQLite run doesn't. `drop_everything` leaves a database that counts as new. |
| `test_schema.py` (extended) | `schema.py` matches the migrated database, `users` and the eight columns included. |
| `test_today.py` | A request's `X-Local-Date` is today for that request: late deals, follow-ups due and the dashboard's months follow it. Missing, malformed, or more than a day from the server's date: the server's date. |
| `test_seed.py` (extended) | The sample team has three people with `example.com` emails. Every record and activity was added by one of them, all three appear, and about a third were last changed by a different one. A reset keeps people outside the sample team. The command refuses while `DATABASE_URL` is set and never touches Supabase, and nothing changes without "yes". |
| `test_auth.py` | Every route but `/health` and `/config` answers 401 with no token, a malformed one, an expired one, the wrong audience, the wrong issuer, or one signed by another key; checked by walking the app's routes, so a new route can't be missed. A valid token gets through. Outside test mode, a token from the stand-in's key is refused. The person comes from the token's subject even when the body or a query names someone else. |
| `test_people.py` | The first request adds the person to `users`; a token with a new name or email updates them. Initials and names (U6): "Ana Ruiz" AR, "Cher" C, "Mary Jo van Dyke" MD, extra spaces ignored, "émile zola" ÉZ, no name gives the email and its first letter. `GET /me`. |
| `test_who_changed.py` | Creating each kind of record sets both people. A change by a second person sets only `updated_by`. Winning a deal sets the main contact's `updated_by` to the winner (D10). A move on the board sets the deal's; the cards renumbered beside it keep theirs (P3). Deleting an organization or contact leaves the linked records' `updated_by` alone. A body with `created_by` or `updated_by` is refused. A record with no one recorded returns `null`. Timelines and recent activity carry who logged each activity. |
| `test_stand_in.py` | In test mode each test person signs in with the test password and the token works on the API; a wrong password gets the error supabase-js reads as invalid credentials; a refresh token gives a new access token; the key is published. Outside test mode none of these routes exists. |
| `test_accounts_routes.py` | `GET /config` needs no token and returns the settings' URL and key, or the stand-in's path in test mode. It never contains `DATABASE_URL`. |
| `test_no_cors.py` (replaces `test_hosts.py`) | A request for any host name is answered. A cross-site preflight gets no `Access-Control-*` headers. |
| `test_search.py` | An organization, a contact by first, last and full name, and a deal, each found by part of its name in another case. `É` finds `é` and the other way round. `%` and `_` match only themselves. Spaces at either end ignored. An empty or 101-character search is refused. At most 5 a group. Names starting with the search come first, then alphabetical. Each result's second line. A token is needed. The query compiled for Postgres uses `lower`, the escape and `COLLATE "C"`. |
| `test_frontend_files.py` | With a built frontend: `/deals/3` gets `index.html`, an asset is served as itself, `/api/nothing` is a JSON 404 and `/api/health` still answers. Without one, nothing is mounted. |

### Frontend unit tests (Vitest)

| File | Tests |
| --- | --- |
| `lib/auth.test.ts` | The client is made from `/api/config`, with a relative test URL made absolute. Wrong credentials and an unreachable service give U2's two messages. `signOut` ends the session. A refused token signs out. |
| `lib/api.test.ts` (extended) | Every request sends the token and the local date. A 401 calls the refused handler and still throws. |
| `components/auth/AuthGate.test.tsx` | Signed out: the sign-in screen at any address, and no API request but `/config`. After signing in, the address asked for (`/` the dashboard). A refused token shows the sign-in screen at the same address and returns there after signing in. Signing out clears the cached records. |
| `pages/SignInPage.test.tsx` | Labeled email and password fields, the button busy while the request is out, the wrong-password message with the email kept, the connection message, the account line, and no sign-up or reset link. |
| `components/ui/PersonBadge.test.tsx` | Shows the initials; the name is in the tooltip and the accessible name. |
| `components/layout/RecordParts.test.tsx`, record page tests (extended) | "Added by" with badge, name and date; "Last changed by" only after a change; "Added before sign-in" with no one recorded. |
| `components/timeline/Timeline.test.tsx`, `pages/DashboardPage.test.tsx` (extended) | Each activity shows who logged it. |
| `components/search/highlight.test.ts` | The matched part found in any case, at the start, middle and end, and accented letters. |
| `components/search/GlobalSearch.test.tsx` | No list for an empty or blank box. Groups in order with their headings, empty ones left out, "No matches for …". The first result highlighted; arrow keys move across groups; Enter and a click open the record and clear the box; one Escape closes, a second clears; a click outside closes. `aria-expanded`, the active option and the count are announced. Old results stay while new ones load, and a late reply to an older search is ignored. |
| `lib/theme.test.ts` | Light by default. Each choice is saved and applied. System follows the device and changes when it does, without a reload. A stored `"dark"` opens Dark. Storage blocked: the choice works for the visit. |
| `components/layout/UserMenu.test.tsx` | The badge opens the menu with name and email. The three theme choices with the current one checked, by mouse and keyboard. "Sign out" signs out. |
| `styles/tokens.test.ts` (unchanged) | Still passes with the badge tokens added. |

### End-to-end tests (Playwright)

Each fails on any console error, and runs in test mode with the stand-in, never Supabase.

| File | Tests |
| --- | --- |
| `auth.setup.ts` | Signs in as Riley Tester through the sign-in screen and saves the session for the other tests. |
| `sc1-start.spec.ts` (updated) | Criterion 1: starting signed out, the sign-in screen; signing in lands on the dashboard with sample data on every screen. |
| `sc10-sign-in.spec.ts` | Criterion 10: signed out, every route shows the sign-in screen and fetches no data; every API route but `/health` and `/config` answers 401 without a token; a wrong password shows the message and keeps the email; signing in opens the page that was asked for; a reload keeps you signed in; "Sign out" in the menu returns to the sign-in screen, and Back shows no records; a token the API refuses brings back the sign-in screen at the same address. |
| `sc11-who-added.spec.ts` | Criterion 11: a sample organization, contact, deal and activity show who added them. A record added by Riley shows Riley; after Sam signs in and edits it, it shows Sam as last changed by. A new activity shows Riley's badge in the timeline and in recent activity. |
| `sc12-search.spec.ts` | Criterion 12: part of an organization's, a contact's and a deal's name in mixed case each finds it; the arrow keys and Enter open one, a click opens another, Escape closes and clears; a search with no match says so. |
| `sc9-dark-mode.spec.ts` (rewritten) | Criterion 9: from the menu, Dark and Light change the whole app from any page and survive a reload with no flash; System follows Chrome's emulated color scheme and switches when it changes; a browser that had chosen dark before opens in Dark; the sign-in screen follows the choice. |
| `sc7-look.spec.ts` (extended) | Screenshots of the sign-in screen, a page with the search list open and one with the menu open, in both modes, with no sideways overflow. |
| `smoke.spec.ts` (updated) | Every route signed in, and the sign-in screen signed out. |
| The other specs | Pass unchanged, signed in. |

### By hand

- Phase 1, step 5, against Supabase: real sign-in, who added a record, sign-up refused, the Data API seeing nothing, and the seed refusing.
- Phase 2: the same searches on SQLite and Supabase.
- Phase 3: ui-check in all three modes.
- Phase 4: `npm start` against Supabase, then the deployed app at its `onrender.com` address (success criterion 6).
- Acceptance criterion 8, after review.
