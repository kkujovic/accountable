# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it summarizes the whole product as it stands today and indexes the area files in `docs/specs/`, one per product area (such as `docs/specs/deals.md`), which hold the detail. Then read only the area files the current change touches.

A change that alters what the product does updates `docs/spec.md` and every area file it affects, in the same change.

- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: coding guidelines; follow them when writing, editing or reviewing code
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has a folder, `docs/changes/<branch name>/`, with its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the current change's folder, not the others.

When a decision changes partway through a change, whether the person asks for it or the build needs it, update everything that states it in the same piece of work: `intent.md` (say what changed and why), `plan.md`, `docs/spec.md`, the affected area files and `docs/STATUS.md`. Before you finish, search them for the old wording, such as a removed file, script, setting or dependency.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Testing

Run `npm run check` from the repo root before you say a piece of work is done. It runs every check and exits non-zero if any fails. It passed only if the output ends with `check: passed` (`check:quick: passed` for the quick run), so look for that line, above all when you pipe the output:

1. Frontend: Prettier, ESLint (recommended TypeScript, React Hooks and accessibility rules) and `tsc`
2. Backend: `ruff format --check`, `ruff check` and `ty`
3. gitleaks over the git history and the files, except the git-ignored `.env` (install it separately: `brew install gitleaks`)
4. `npm test` (below)

`npm run check:quick` runs the same checks without the end-to-end tests, for while you work. `npm run format` fixes the formatting. A function's cyclomatic complexity is at most 15, and unit tests must cover at least 80% of the frontend and of the backend. Don't weaken or suppress a rule to get a pass; if a rule doesn't suit the project, ask first. Likewise, don't write or change a test to accept something that `docs/spec.md`, an area file in `docs/specs/` or the change's `plan.md` rules out: ask first.

`npm test` runs these suites in order and stops at the first one that fails:

1. `npm run test:backend`: backend unit tests with coverage (pytest, `backend/tests/`)
2. `npm run test:frontend`: frontend unit tests with coverage (Vitest, `frontend/src/**/*.test.ts(x)`)
3. `npm run test:e2e`: end-to-end tests (Playwright in installed Chrome, `e2e/`). They start the API on port 8100 and the app on port 5273 with their own database, `data/e2e.db`, so nothing else needs to be running.

To run just one suite while fixing it, use its script on its own.
