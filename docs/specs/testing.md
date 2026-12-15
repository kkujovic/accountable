# Spec: Testing

The test suites and the acceptance criteria. Part of [the spec](../spec.md).

`npm test` runs the three suites below and fails if any test fails. None of them touches the user's data. The two unit suites also fail if their coverage is under 80%.

`npm run check` runs the formatting, lint, type and secret checks, with a complexity limit of 15 per function, and then `npm test`. `AGENTS.md` lists them.

- **Backend (pytest, `backend/tests/`)**: the business rules, the delete rules, timelines, dashboard figures, moving and renumbering, persistence and the sample data. Each test gets a fresh database.
- **Frontend (Vitest, `frontend/src/`)**: formatting, the stage rules on screen (D13), the table, the forms and the board's optimistic totals (P6). The board's move cases are shared with the backend (`backend/tests/move_cases.json`).
- **End to end (Playwright in installed Chrome, `e2e/`)**: one file per acceptance criterion 1 to 7 (`sc1` to `sc7`), and one for criterion 9, plus a smoke test of every route. The run starts its own servers on ports 8100 and 5273 with `data/e2e.db`, and each test fails on any browser console error.

## Acceptance criteria

1. Someone non-technical can start Accountable with the one documented command, land on the dashboard, and see sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first, and linked records end up as described above. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to.
4. Dragging a deal to another column changes its stage and probability, and the deals list shows both. A card dropped anywhere in a column stays there after a refresh. The board's and columns' figures change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. Moving to Won or Lost applies D9 to D11.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does each change of stage. An activity on a deal also appears in its main contact's timeline. Follow-ups that are overdue or due in the next 7 days show on the dashboard until they're marked done.
6. The dashboard's figures match the data, and reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand in both modes. The dashboard has a line chart, a bar chart and a visual of the pipeline.
8. Someone has used it end to end in Chrome the way a salesperson would, by hand: every section and every action above, with refreshes and restarts along the way and `npm run seed` at the end, each screen checked by eye in both light and dark mode, and no errors in the browser's console. Passing tests is necessary, but it isn't enough.
9. The "Dark mode" switch turns the whole app dark or light from any page, and the choice is still there after a reload.
