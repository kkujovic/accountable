# Spec: Sample data and commands

The sample data and the commands that run, reset and test the app. Part of [the spec](../spec.md).

## Decisions

Concern 4. **One command.** Node.js and uv are installed once, and the first `npm install` needs the internet. After that, `npm run dev` is the single daily command. `docs/STATUS.md` has the steps and versions.

## Requirements

- **S1** When the database is new, the backend fills it with sample data. A database the user has emptied isn't refilled. If filling a new database fails, its tables are dropped so the next start tries again. `npm run seed` asks "This deletes all your data and loads the sample data. Type yes to continue", and on "yes" resets the database to the sample data.
- **S2** The sample data portrays a salesperson at a B2B software company selling subscriptions and implementation work: 15 organizations across at least 6 industries, 48 contacts at every status (about half customers), 45 deals from about $5,000 to $250,000 at every stage (open deals mostly due in the next 3 months, 3 or 4 late), Won and Lost deals over the last 6 months (every month has a Won deal), and some Lost deals with reasons.
- **S3** Every deal has a stage history consistent with its stage, so the funnel and the timelines look real. About 80 activities, with about 5 follow-ups overdue and 5 due in the next 7 days.
- **S4** Sample dates are worked out from the day the seed runs, so the data looks current on a fresh start. Apart from that the data is fixed, so every reset gives the same records.
- **S5** `npm run dev` starts the backend and frontend together and, once both are up, opens the dashboard in Chrome (or the default browser if Chrome isn't found). `npm test` runs all tests and fails if any fails. Both work the same on Mac, Linux and Windows.

## API

| Method and path | Purpose |
| --- | --- |
| `POST /test/reset` | Reloads the sample data. Exists only when `ACCOUNTABLE_TEST_MODE=1` |
