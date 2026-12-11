# Status

The MVP from `docs/plan.md` is built: all nine phases are done and `npm test` passes. What's left is the walk-through by hand (success criterion 8), below.

## Running it

One-time setup, from the repo root, needs Node 22.22+, 24 or 26 (what React Router 8 and Vitest 5 support), [uv](https://docs.astral.sh/uv/) (it fetches Python 3.12 itself) and Google Chrome:

```
npm install
uv sync
```

Daily use:

- `npm run dev` starts the API on port 8000 and the app on port 5173, then opens the dashboard in Chrome. The first start creates `data/accountable.db` with the sample business. Stop it with Ctrl+C.
- `npm run seed` deletes everything and loads the sample data again. It asks you to type `yes` first.
- `npm test` runs the backend tests (pytest), the frontend tests (Vitest) and the end-to-end tests (Playwright in your installed Chrome). The end-to-end tests use their own database, `data/e2e.db`, on ports 8100 and 5273, so they never touch your data. Screenshots of every section at 1440px and 1280px land in `test-results/look/`.

## Still to do

- The walk-through by hand (success criterion 8, in `docs/plan.md` under Proof): run `npm run dev`, and in Chrome with the console open use every section and action as a salesperson would, refresh and restart along the way, run `npm run seed` at the end, and check each screen against the brand and mockup C. Record here when it was done and what it found.

## Done

- Plan: interviewed the student and updated `docs/intent.md` with deletion rules, stage probabilities, what happens when a deal is won or lost, the dashboard ranges, the sample business, Chrome as the target browser, and priorities.
- Design: wrote `docs/spec.md` with 15 concerns (each with a recommendation), numbered requirements, the data model, API, screens, brand tokens and the test approach. All 15 concerns agreed with the student.
- Design: made three mockups of the dashboard and pipeline in `docs/mockups/` (A Panels, B Focus, C Ledger), each an HTML file with a full-page screenshot beside it. They share sample data in `data.js` and icons in `icons.js`. The student chose C (Ledger) with A's smooth revenue curve; `docs/spec.md` records the choice and its Screens section now describes C.
- Build: wrote `docs/plan.md` with the files that change, nine phases of work (scaffolding, database, backend services, sample data, frontend foundation, tables and record pages, pipeline board, dashboard, finish), the risks with their mitigations and the choices the plan makes beyond the spec, and the proof: backend, frontend and end-to-end tests, plus the walk-through by hand. No code yet.
- Build, Phase 0: npm workspace with `frontend/`, `pyproject.toml` (Python 3.12, uv), Vite + React + TypeScript + Tailwind, FastAPI, Playwright in installed Chrome. `npm run dev`, `npm run seed` and `npm test` (pytest, Vitest, Playwright) wired up.
- Build, Phase 1: SQLite through SQLAlchemy Core, Alembic migration `0001_initial` matching `schema.py` (a test compares them), foreign keys switched on for every connection, `GET /api/meta`.
- Build, Phase 2: every backend service and endpoint in the spec's API, plus `GET /api/contacts/status-counts` and `GET /api/summary`. Stage rules (D8 to D12, P7, P8) live in `services/deals.py`; the board's move in `services/pipeline.py`, with move cases shared with the frontend in `backend/tests/move_cases.json`.
- Build, Phase 3: the sample business in `backend/accountable/seed/sample_data.py` (15 organizations, 48 contacts, 45 deals, 81 activities, the mockup's companies and people), seeded into a new database at startup; `npm run seed` asks for "yes" then resets; `POST /api/test/reset` only in test mode. 122 backend tests pass.
- Build, Phase 4: frontend foundation. Brand tokens and bundled fonts in `index.css`; API client with field errors, formatting, stage styles and the D13 stage rules in `src/lib/`; TanStack Query hooks with one refresh rule (`api/keys.ts`); the board's optimistic move (`boardState.ts`, tested against the shared move cases); shared UI (buttons, panels, dialogs, delete confirmation with impact, fields, searchable select, search box, segmented filter, pills); `DataTable` with search, sort, row click and row actions; the app shell (sidebar with counts and the Today card, page header) with every route on a placeholder page. 37 Vitest tests and 10 Playwright smoke tests pass; typecheck is clean.
- Build, Phase 5: the Organizations, Contacts and Deals tables (Contacts with the status filter in the URL), record pages with linked records and timelines, forms in dialogs with Zod checks and the server's 422 errors shown beside their fields, the deal form's stage rules on screen (D13) and the main contact list with the organization's contacts first, the lost reason dialog after a save that makes a deal Lost, activities logged, edited, deleted and follow-ups ticked in timelines, and delete confirmations that say what happens to linked records. The e2e tests found a backend bug: a deal saved with `lost_reason: null` gave a 500. It's fixed, with a regression test. 123 backend, 57 Vitest and 24 Playwright tests pass (criteria 2, 3 and 5; criterion 5's dashboard steps come with the dashboard in Phase 7).
- Build, Phase 6: the pipeline board. Arrow headers for open stages and rounded ones for Won and Lost, each with count, value and expected revenue, and the board totals in the page header. Cards show late banners and compact Won and Lost cards show the lost reason. Drag and drop works with the mouse and the keyboard (Space, arrows, Space; Escape cancels): the card lifts and tilts, and a Cerulean outlined gap shows where it will land. A move shows at once with new totals and goes back with an error toast if the save fails. Each column has its own "Add deal" button, and the board has a search box. Dropping on Lost asks for the reason. The e2e tests found two board bugs, both fixed. dnd-kit's keyboard getter sent ArrowRight to a card in the same column, because the tilted overlay's box starts left of the card; Left and Right now go to the next column at the same place. A slow mouse drag across a column boundary flipped the card between two columns until React gave up; the column now comes from the pointer's x position, and the place within it from the nearest card. 123 backend, 60 Vitest and 31 Playwright tests pass (criterion 4 included, with a reload after each kind of drop). At 1280px the board scrolls sideways inside its own area.
- Build, Phase 7: the dashboard, matching mockup C.
  - Four headline figures. Revenue won shows its change from last month, and win rate its won and lost counts, each with a trend line. Open pipeline and expected revenue have a thin bar split by stage, as the spec says.
  - Revenue won per month in Recharts: a smooth curve with the page's one gradient, a pale hover band and a Midnight tooltip above the dot, plus a table of the same figures for screen readers.
  - Deals won per month as Marigold bars, with the current month paler and a note under the chart.
  - The funnel as five arrow steps, each with the share kept from the step before.
  - The open pipeline as a ring with a legend.
  - Every follow-up due, with calendar tiles and a "Done" button that takes it off at once and puts it back if the save fails.
  - The 10 latest activities and stage changes, each linked to its record.
  - The Today card's links scroll to the follow-ups.
- Phase 7 changes and checks:
  - Two differences from the mockup, both from the spec. There's no "Log activity" button in the dashboard header, because A1 and A2 log activities from a contact or deal page only. Follow-ups lists every one due (H7), not just five.
  - The stage colors fail the dataviz palette check for Marigold beside Coral (ΔE 14.5 against a floor of 15) and are low contrast on white. The brand fixes these colors, so every colored mark is named in text: labels on the funnel steps, a legend for the ring and the stage bars' accessible names.
  - At 1280px the Contacts and Deals tables were wider than the page. Below 1400px, long names, organizations, job titles and emails now end in an ellipsis, with the full text on hover, and cells have less padding. Every page fits at 1280px.
  - sc5 now covers the dashboard steps, and new specs cover criteria 1, 6 and 7. sc7 saves full-page screenshots of every section at 1440px and 1280px to `test-results/look/`.
  - 123 backend, 60 Vitest and 42 Playwright tests pass.
- Build, Phase 8: the finish.
  - `npm test` passed in a fresh copy of the branch's files: `npm ci`, `uv sync`, then 123 backend, 60 Vitest and 42 Playwright tests. Every Playwright test fails on any console error, and together they open every page and every form and confirmation dialog.
  - `npm run dev` had a bug: `concurrently -k` stopped the API and the app as soon as the script that opens Chrome finished. It now uses `--kill-others-on-fail`, so the servers keep running and a crash in one still stops the rest. Checked: Chrome opens on the dashboard, the API answers through the app's `/api` proxy, and a new database gets the sample data.
  - `npm run seed` changes nothing unless you type `yes`, then loads the sample data.
  - The scripts were read for Windows. No shell-only syntax: no `export`, no inline environment variables, no `rm`. Paths are built with `pathlib`, and the SQLite URL uses forward slashes. These are untested on Windows itself.
