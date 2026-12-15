# Spec: Sample data and commands

The sample data and the commands that run, reset and test the app. Part of [the spec](../spec.md).

## Decisions

Concern 4. **One command.** Node.js and uv are installed once, and the first `npm install` needs the internet. The Supabase settings go in `.env` once (R1). After that, `npm run dev` is the single daily command. Signing in needs the internet (R3). `docs/STATUS.md` has the steps and versions.

## Requirements

- **S1** When the database is new, the backend fills it with sample data. A database the user has emptied isn't refilled. If filling a new database fails, its tables are dropped so the next start tries again. `npm run seed` resets whichever database is in use (R2) to the sample data, after asking. For the local file it asks "This deletes all your data and loads the sample data. Type yes to continue". For Supabase it asks "This deletes all the data in Supabase, for everyone on your team, and loads the sample data. Type yes to continue". It goes ahead only on "yes". A reset leaves the people in the `users` table alone, apart from the sample team (S6).
- **S2** The sample data portrays a salesperson at a B2B software company selling subscriptions and implementation work: 15 organizations across at least 6 industries, 48 contacts at every status (about half customers), 45 deals from about $5,000 to $250,000 at every stage (open deals mostly due in the next 3 months, 3 or 4 late), Won and Lost deals over the last 6 months (every month has a Won deal), and some Lost deals with reasons.
- **S3** Every deal has a stage history consistent with its stage, so the funnel and the timelines look real. About 80 activities, with about 5 follow-ups overdue and 5 due in the next 7 days.
- **S4** Sample dates are worked out from the day the seed runs, so the data looks current on a fresh start. Apart from that the data is fixed, so every reset gives the same records.
- **S5** `npm run dev` starts the backend and frontend together and, once both are up, opens the app in Chrome (or the default browser if Chrome isn't found): the dashboard, after the sign-in screen if no one is signed in in that browser. It uses Supabase for the data when `DATABASE_URL` is set, and the local file when it isn't. `npm test` runs all tests and fails if any fails. They work the same on Mac, Linux and Windows.
- **S6** The sample data includes a sample team of three people, who exist only in the `users` table and can't sign in, with made-up names and `example.com` emails. Every sample record and activity was added by one of them, spread across all three, and about a third were last changed by a different one, so a demo shows a team at work.
- **S7** `npm run dev:test` starts the app in test mode (U12) with its own database, `data/ui.db`, refilled with the sample data at each start. It needs no `.env` and never reaches Supabase. ui-check uses it, signed in as a test person.
- **S8** `npm start` builds and runs the app as Render does (R5).
- **S9** `npm run dev:sqlite` is `npm run dev` on the local file, `data/accountable.db`, even when `.env` sets `DATABASE_URL`. Sign-in still goes through Supabase Auth, so it needs the two Supabase settings (R3). The file keeps its data between runs. It uses the same ports as `npm run dev`, so the two can't run at once.

## API

| Method and path | Purpose |
| --- | --- |
| `POST /test/reset` | Reloads the sample data. Exists only when `ACCOUNTABLE_TEST_MODE=1` |
| The sign-in stand-in's routes, under `/test/auth` | Sign the test people in and publish the key their tokens are signed with (U12). Exist only when `ACCOUNTABLE_TEST_MODE=1` |
