# Spec: Sample data and commands

The sample data and the commands that run, reset and test the app. Part of [the spec](../spec.md).

## Decisions

Concern 4. **One command.** Node.js and uv are installed once, and the first `npm install` needs the internet. After that, `npm run dev` is the single daily command, with no Supabase settings and no internet. The Supabase settings go in `.env` only for `npm start` (R1). `docs/STATUS.md` has the steps and versions.

## Requirements

- **S1** When the database is new, the backend fills it with sample data. A database the user has emptied isn't refilled. If filling a new database fails, its tables are dropped so the next start tries again. `npm run seed` resets the local copy's file (`data/accountable.db`, or the `ACCOUNTABLE_DB` path) to the sample data, after asking "This deletes all your data and loads the sample data. Type yes to continue". It goes ahead only on "yes". It never touches Supabase: with `DATABASE_URL` set in the shell it refuses, before asking (Concern 21). A reset leaves the people in the `users` table alone, apart from the sample team (S6).
- **S2** The sample data portrays a salesperson at a B2B software company selling subscriptions and implementation work: 15 organizations across at least 6 industries, 48 contacts at every status (about half customers), 45 deals from about $5,000 to $250,000 at every stage (open deals mostly due in the next 3 months, 3 or 4 late), Won and Lost deals over the last 6 months (every month has a Won deal), and some Lost deals with reasons.
- **S3** Every deal has a stage history consistent with its stage, so the funnel and the timelines look real. About 80 activities, with about 5 follow-ups overdue and 5 due in the next 7 days.
- **S4** Sample dates are worked out from the day the seed runs, so the data looks current on a fresh start. Apart from that the data is fixed, so every reset gives the same records.
- **S5** `npm run dev` starts the backend and frontend together and, once both are up, opens the app in Chrome (or the default browser if Chrome isn't found): the dashboard, after the sign-in screen if no one is signed in in that browser. It is always the local copy (R2): test mode, signed in through the stand-in (U12), on `data/accountable.db`, which keeps its data between runs. It never reaches Supabase, whatever the shell or `.env` holds. `npm test` runs all tests and fails if any fails. They work the same on Mac, Linux and Windows.
- **S6** The sample data includes a sample team of three people, who exist only in the `users` table and can't sign in, with made-up names and `example.com` emails. Every sample record and activity was added by one of them, spread across all three, and about a third were last changed by a different one, so a demo shows a team at work.
- **S7** `npm run dev:test` is `npm run dev` with its own database, `data/ui.db`, refilled with the sample data at each start, and without opening Chrome. ui-check uses it, signed in as a test person. The two use the same ports, so only one runs at a time.
- **S8** `npm start` builds and runs the app as Render does (R5), against Supabase.

## API

| Method and path | Purpose |
| --- | --- |
| `POST /test/reset` | Reloads the sample data. Exists only when `ACCOUNTABLE_TEST_MODE=1` |
| The sign-in stand-in's routes, under `/test/auth` | Sign the test people in and publish the key their tokens are signed with (U12). Exist only when `ACCOUNTABLE_TEST_MODE=1` |
