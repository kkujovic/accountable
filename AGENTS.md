# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it describes the whole product as it stands today.

- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: coding guidelines; follow them when writing, editing or reviewing code
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has a folder, `docs/changes/<branch name>/`, with its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the current change's folder, not the others.

## Testing

Run `npm test` from the repo root before you say a piece of work is done. It runs every test and exits non-zero if any fails:

1. `npm run test:backend`: backend unit tests (pytest, `backend/tests/`)
2. `npm run test:frontend`: frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`)
3. `npm run test:e2e`: end-to-end tests (Playwright in installed Chrome, `e2e/`). They start the API on port 8100 and the app on port 5273 with their own database, `data/e2e.db`, so nothing else needs to be running.

The suites run in that order and stop at the first one that fails. To run just one suite while fixing it, use its script on its own. Fix failures until `npm test` passes.
