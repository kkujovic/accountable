# Status

The MVP from `docs/changes/mvp/plan.md` is built, and so is dark mode (`docs/changes/dark-mode/plan.md`); it has been reviewed and the harness improved, its review findings are still open (below), and the merge is next. What's also left is the walk-through by hand (acceptance criterion 8 in `docs/spec.md`), below.

## Running it

One-time setup, from the repo root, needs Node 22.22+, 24 or 26 (what React Router 8 and Vitest 5 support), [uv](https://docs.astral.sh/uv/) (it fetches Python 3.12 itself), Google Chrome and, for `npm run check`, [gitleaks](https://github.com/gitleaks/gitleaks) (`brew install gitleaks` on a Mac):

```
npm install
uv sync
```

`npm install` also sets up the git pre-commit hook (lefthook, `lefthook.yml`), which formats the staged files and runs lint, types and gitleaks, without the tests.

Daily use:

- `npm run dev` starts the API on port 8000 and the app on port 5173, then opens the dashboard in Chrome. The first start creates `data/accountable.db` with the sample business. Stop it with Ctrl+C.
- `npm run seed` deletes everything and loads the sample data again. It asks you to type `yes` first.
- `npm run check` runs every check and test; `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting.
- `npm test` runs the backend tests (pytest), the frontend tests (Vitest) and the end-to-end tests (Playwright in your installed Chrome). The end-to-end tests use their own database, `data/e2e.db`, on ports 8100 and 5273, so they never touch your data. Screenshots of every section at 1440px and 1280px, in light and dark mode, land in `test-results/look/`. `SAVE_SCREENSHOTS=1 npx playwright test sc9` saves the four in `docs/changes/dark-mode/` again.

## Still to do

- The walk-through by hand (acceptance criterion 8 in `docs/spec.md`): run `npm run dev`, and in Chrome with the console open use every section and action as a salesperson would, in both modes, refresh and restart along the way, run `npm run seed` at the end, and check each screen against the brand and mockup C. Record here when it was done and what it found.

## Review findings

### Dark mode

Reviewed against `main` with `docs/REVIEW.md` (style skipped). No Important findings. Five others, none fixed yet:

1. **Spec and plan:** `docs/spec.md` (Colors) says text on a tint is at least 4.5:1 in both modes, but the "expected" line on the Negotiation column header is 4.27:1 in light mode. Either qualify the sentence or darken the text.
2. **Intent:** placeholder text is 3.88:1 in dark mode. Still to decide: whether placeholders count as text for the contrast rule.
3. **Plan:** the date picker and select popups haven't been looked at in dark mode, and there's no record of checking hot reload under `npm run dev`.
4. **Undescribed code:** `docs/spec.md` doesn't say that the switch still works, until a reload, when local storage is blocked.
5. **Nit:** the "no colors outside the tokens" test misses named colors, `hsl()`, `oklch()` and Tailwind's palette classes. None are in the code.

### MVP

The branch was reviewed against `main` with `docs/REVIEW.md` (bugs, security, matches spec and plan; style skipped). Five findings, all fixed. After the fixes `npm test` passes: 133 backend, 63 Vitest and 42 Playwright tests. The new backend tests for findings 1 and 3 were checked to fail against the old code. The board closing the reason dialog when a move to Lost fails isn't covered by a unit test: jsdom's fake layout can't drive a keyboard drag to the Lost column, so `LostReasonDialog.test.tsx` covers the dialog itself.

1. **Important, bug: saves were committed after the reply was sent.** `get_conn` is a FastAPI dependency with `yield`, and FastAPI runs its exit after the response has gone out, so the `COMMIT` came after the browser already had its 200. The refetch that follows every save could read the old rows (a card could jump back after a drop, P3/P6; the dashboard could miss a change, H8), and a commit that failed was reported as saved (G2). *Fix:* the routers use `Depends(get_conn, scope="function")`, so the transaction commits before the response is built. A test checks the row is in the database when the response starts.
2. **Bug: a lost reason could be dropped while the app said "Reason saved".** If the move to Lost failed, the reason dialog's save landed on a deal that wasn't Lost; the server cleared the reason and replied 200. *Fix:* the server refuses a lost reason on a deal that isn't (or isn't becoming) Lost, with a 422 on `lost_reason`, on create and on edit. On the board, "Save reason" waits for the move to finish, and the dialog closes if the move fails.
3. **Bug: a new database whose first seed failed was never seeded.** The migrations had already committed, so the next start didn't count the database as new. *Fix:* if seeding a new database fails, its tables are dropped again, so the next start migrates and seeds it from scratch.
4. **Security: the API didn't check the `Host` header.** A malicious page using DNS rebinding could read the CRM's data from port 8000 while the app ran. *Fix:* the API only answers requests for `localhost` or `127.0.0.1` (Starlette's `TrustedHostMiddleware`), and the backend tests talk to it as `localhost`.
5. **Spec and plan: recent activity didn't say "Moved from X to Y".** The design check had changed a stage change in recent activity to "Deal: ● New → ● Qualified", and changed the sc5 test to match, while the intent and the plan's sc5 expect "Moved from New to Qualified". *Fix:* a stage change in recent activity reads "Moved from ● New to ● Qualified", with the deal (linked), its organization and when under it, laid out like the activity entries beside it. sc5 checks the plan's wording again.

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
- Testing: checked that `npm test` runs all three suites and fails if any test fails. A temporary failing test in pytest, Vitest and Playwright each gave exit code 1. `npm test` passes: 123 backend, 60 Vitest and 42 Playwright tests. `AGENTS.md` now has a Testing section that says how to run it.
- Design check against mockup C: ran the app and compared the dashboard and pipeline with `docs/mockups/mockup-c.png` in Playwright at 1440px, then checked every page at 1280px.
  - The root font size was 14px, so every Tailwind size in rem came out at 87.5%: the sidebar was 224px, not the spec's 256px, and paddings and gaps were all a little small. The 14px now sits on `body` only, so rem is 16px and the sizes match the mockup.
  - Dashboard: the revenue chart's grid lines are dashed, as in the mockup. The deals-won bars are 26px tall. The ring's centre shows "$616.5k" (one decimal), and its box fits the ring, so "Negotiation" fits in the legend. Recent activity uses rounded square icons, and a stage change shows its two stage dots with the deal and organization under it (worded "Moved from … to …" since the review, finding 5). "+23% vs November" no longer wraps, and "Done" lines up with the panel edge.
  - Pipeline: the columns had a fixed height (`100vh - 330px`) that ran 53px past the window, so the page and the columns both scrolled. The board now measures where its columns start and fills the window exactly. The columns have no visible scrollbar (as in the mockup; an always-on one took 11px from the Won and Lost cards). Won and Lost are 0.9 of an open column, not 0.8, so a name like "Implementation" fits beside its value, and long names hyphenate or break rather than pushing the card wider than its column.
  - Tables: with the larger paddings, the Contacts and Deals tables were wider than their panel at 1280px, and Deals was at 1440px too. Below 1400px, the main area's right padding and the cell padding are a little smaller, and long text now ends in an ellipsis at every width.
  - Left as they are, because the spec chose them: no "Log activity" button on the dashboard, no "Late" or "Closing this month" chips, stage bars rather than trend lines for open pipeline and expected revenue, every follow-up due listed, every Won and Lost deal on the board, and the probability shown on each card.
  - `npm test` failed while `npm run dev` was running, because Vite 8 refuses a second dev server for the same project. The tests' own server now passes `--bypass-lock`, since it runs on its own port with its own database. 123 backend, 60 Vitest and 42 Playwright tests pass.
- Docs reorganized for future changes: the MVP's `intent.md` and `plan.md` are in `docs/changes/mvp/` (older entries here use their old paths), `docs/spec.md` now describes the whole product as built, `AGENTS.md` says to read it first and only the current change's folder, and `docs/REVIEW.md` flags code the spec doesn't describe. No code changed.
- `AGENTS.md` points to the coding guidelines in `docs/STANDARDS.md`, and `docs/REVIEW.md` checks every change against them. No code changed.
- Checks: added `npm run check`, `npm run check:quick` and `npm run format` (Prettier, ESLint, `tsc`, ruff, ty, gitleaks, complexity at most 15, unit coverage at least 80%) and fixed what they found, with no rule switched off or suppressed. All code was reformatted at 100 columns. Frontend coverage went from about 50% to over 90%.
  - Bugs fixed, each with a test: a Won or Lost deal lost its close date if the form went to the other closed stage and then reopened it; the offline save error ended "?."; the delete dialog stayed on "Checking…" if the check failed; on a tall window a keyboard move skipped an empty pipeline column (P9).
  - `jsx-a11y/no-autofocus`: dialogs now move focus to the marked first field through Radix's `onOpenAutoFocus`, so the same field has focus as before.
  - `typescript-eslint` can't read TypeScript 7 yet, so `typescript` is the 6.0 compatibility build and `tsc` is still 7. `jsx-a11y` doesn't declare ESLint 10, so `package.json` overrides that; its rules were checked to fire.
  - Not covered: `e2e/`, `scripts/` and `playwright.config.ts` get no lint or type check.
- Hooks: three, each tried against cases it should stop and cases it should let through.
  - Git pre-commit (`lefthook.yml`): formats the staged files, then runs lint, types and gitleaks over the staged changes. No tests. It refuses the commit if lefthook or gitleaks isn't installed.
  - Claude Code, end of turn (`.claude/hooks/check-on-stop.mjs`): runs `npm run check:quick` and sends a failure back to the agent. It blocks once, then lets the agent stop.
  - Claude Code, before a tool call (`.claude/hooks/protect-env.mjs`): refuses edits to `.env` and `.env.*`, though not `.env.example`, and any shell command that names them. It reads the command's text, so it stops mistakes rather than a determined workaround: a name built at run time, such as by a glob, gets through.
- Harness: `docs/IMPROVE.md` says how to improve the harness after each change, and `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge. No code changed.
- Dark mode, spec: `docs/spec.md` now describes the product with dark mode (Concern 16, G8, G11, G12, the dark colors and acceptance criterion 9), ahead of the build. No code changed yet.
- Dark mode, build: the "Dark mode" switch at the bottom of the sidebar, all of `docs/changes/dark-mode/plan.md`.
  - Every color is a token in `frontend/src/styles/index.css`, holding both values with `light-dark()`. No component writes a color, and a test keeps it that way. The mode is set by a script in `index.html` before the first paint and kept in local storage.
  - The production build rewrites `light-dark()` as CSS variables. They follow the mode, checked in the built app, so the plan's fallback wasn't needed.
  - Light mode was compared with screenshots taken before the change, with the switch hidden: the only differences were a few anti-aliased pixels that also differ between two runs of the same code.
  - Checked by eye in dark mode at 1440px and 1280px. The browser's own date picker and select popups don't show in screenshots, so they still need a look by hand.
  - Known, from before dark mode: in light mode the "expected" line on the Negotiation column header is 4.27:1, under the spec's 4.5:1. Left as it is, because light mode was to stay the same. `styles/tokens.test.ts` lists it with the other light pairs under 4.5:1, none of which is on screen. In dark mode every pair passes.
- Harness, after dark mode: `npm run check` and `npm run check:quick` end with `check: passed` or `check:quick: passed`, so a piped run still shows the verdict. `AGENTS.md` says to ask before a test accepts something the spec or plan rules out. `docs/IMPROVE.md` says where to find what went wrong and keeps a list of mistakes seen once.
- Spec split by area (multi-user branch, Design): `docs/spec.md` is now a short summary of the product with an index, and the detail lives in `docs/specs/` (general, organizations, contacts, deals, pipeline, activities, dashboard, sample-data, architecture, brand, testing). The wording is unchanged; each decision is labeled "Concern N" in the area file it shapes, and the index says where each one is. `AGENTS.md` says to read `docs/spec.md` first and then only the area files a change touches, and to update the affected files in the same change. `docs/REVIEW.md`, the reviewer and ui-check cover the area files. No code changed.
- Multi-user, plan: wrote `docs/changes/multi-user/plan.md`. It splits the work into eight parts plus a lead who owns the wiring files, so that no two agents edit the same file. Phases: sign-in and the database, search, the user menu, then deploy. It makes the case for four new dependencies (psycopg, PyJWT, python-dotenv, supabase-js), lists the risks and the choices it makes, and lists the unit and end-to-end tests. No code yet.
