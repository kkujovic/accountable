# Spec: Accounts

Signing in and out, the people on the team, who added and changed each record, and the menu under your initials. Part of [the spec](../spec.md).

## Decisions

Concern 17. **Sign-in belongs to Supabase Auth.** People sign in with an email and password through Supabase Auth, and the browser holds only the publishable key. The backend checks the access token on every request and takes the person from the token, never from the request body, a query or another header. Accounts are added in Supabase's dashboard, and Supabase's own sign-up is switched off in the project (R10): the app has no sign-up page, no password reset and no way to change a name or password. Everyone who can sign in can do everything (no roles).

Concern 18. **People come from the token.** The backend has no key that can read Supabase's list of users, so it keeps a `users` table of its own, filled from the tokens it checks. A person appears there the first time they use the app, and their name and email are brought up to date whenever their token carries new ones. A display name changed in Supabase's dashboard therefore shows once that person's session has picked it up (within the hour, or at their next sign-in). Records point at this table, so the same code works on SQLite and Postgres, and a person removed from Supabase keeps their name on what they added.

## Requirements

- **U1** Signed out, every address shows the sign-in screen, and no data is fetched. After signing in, the app opens the address that was asked for (the dashboard for `/`).
- **U2** The sign-in screen has an email field, a password field and a "Sign in" button. A wrong email or password shows "That email and password don't match." under the form, and keeps the email. If Supabase can't be reached it shows "Can't reach the sign-in service. Check your connection and try again." A line under the form says "To get an account, ask whoever runs Accountable for your team." There is no sign-up link and no password reset.
- **U3** A person stays signed in across reloads and restarts of the browser until they sign out or their session ends. The token is renewed quietly before it runs out. If the API refuses a token, the app shows the sign-in screen at the same address and opens it again after signing in.
- **U4** "Sign out" in the user menu ends the session, clears every record held in the browser and shows the sign-in screen, so the next person at that browser sees nothing of the last one's session. The theme choice stays (G12).
- **U5** Every API route except `GET /health`, `GET /config` and, in test mode only, the test routes under `/test` (the sign-in stand-in can't ask for the token it hands out, U12) refuses a request without a valid token with 401. A valid token is signed by the Supabase project in `SUPABASE_URL` (checked against its published keys), has not expired and is for the `authenticated` audience. The person is the token's subject. In test mode the backend also trusts tokens from its own sign-in stand-in (U12), and only then.
- **U6** A person is shown by the display name set for them in Supabase's dashboard (`display_name` in their user metadata), or by their email when they have none. Their initials come from the same: the first letters of the first and last words of the name (one letter for a one-word name), or the first letter of the part of the email before the `@`, in capitals.
- **U7** Each organization, contact, deal and activity records who added it and who last changed it. Adding a record sets both to the person who added it. Any change made through the API sets who last changed it, including changes the rules make: the contact made a customer when a deal is won (D10) is changed by whoever won the deal, and a deal moved on the board is changed by whoever moved it. Renumbering the other cards in a column (P3) and the links cleared when a record is deleted (O4, C6) don't count as changes.
- **U8** Each record page shows "Added by" with the person's initials and name and the date, and "Last changed by" in the same way once the record has been changed after it was added. Each activity in a timeline, and each activity in the dashboard's recent activity, shows the initials of the person who logged it, with their name in a tooltip and for screen readers. A record with no one recorded (one added before this change in an existing local database) shows "Added before sign-in".
- **U9** A round badge with the signed-in person's initials sits at the right of the top bar on every page. It opens the user menu, which shows their name and email, then a "Theme" group of three choices, Light, Dark and System (G11), the current one marked, then "Sign out". The menu works with the keyboard and screen readers hear the choices and which is selected.
- **U10** Everyone signed in works on the same organizations, contacts, deals and activities, and can add, change and delete any of them.
- **U11** The `users` table is kept from the token on each request (Concern 18). Nothing in the app adds, changes or deletes a person in Supabase.
- **U12** In test mode (`ACCOUNTABLE_TEST_MODE=1`) the backend stands in for Supabase Auth: it signs in a fixed set of test people with a test password and signs their tokens with a key of its own, and `GET /config` points the browser at it. The local copy (`npm run dev`, R2), the end-to-end tests and ui-check sign in this way, so they need no real password and never reach Supabase.

## Data model

**users**

| Column | Type | Notes |
| --- | --- | --- |
| id | text | the person's Supabase user id (a UUID), primary key |
| email | text | required |
| display_name | text | nullable |

`organizations`, `contacts`, `deals` and `activities` each have:

| Column | Type | Notes |
| --- | --- | --- |
| created_by | text → users | nullable (older rows), `ON DELETE SET NULL`. Set on create, never changed |
| updated_by | text → users | nullable (older rows), `ON DELETE SET NULL`. Set on create and on every change (U7) |

Rows are never deleted from `users`, so the foreign keys only guard the data.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /config` | No token needed. The Supabase URL and publishable key the browser signs in with (in test mode, the stand-in's) |
| `GET /me` | The signed-in person: id, email, name and initials |

Each organization, contact, deal and activity the API returns carries `created_by` and `updated_by`, each as the person's id, name and initials (U6), or `null` when no one is recorded. Requests can't set them: they come from the token.

## Screens

**Sign-in screen.** The page color with no sidebar or top bar. One centered panel, 400px wide: the Accountable wordmark and the tagline "Sales, kept in order" in italic Instrument Serif, then "Sign in" as the title, the email and password fields with labels above, and a full-width Sea Green "Sign in" button that shows it's working while the request is out. The error line is Raspberry ink. The account line sits under the panel in `ink-muted`. It follows the chosen theme.

**User menu.** The badge is 32px, filled in the team badge colors ([brand](brand.md)) with the initials in Instrument Sans semibold, and shows a Cerulean focus ring. The menu opens below it, aligned right, 240px wide, in the panel color: the name in semibold and the email in `ink-muted`, then "Theme" with the three choices as a segmented control with Lucide icons (Sun, Moon, Monitor) and labels, then "Sign out" with its icon. Groups are separated by space, not lines.

**Who added it.** On record pages "Added by" and "Last changed by" are label and value pairs in the header card: a 20px initials badge, the name, and the date in JetBrains Mono. In timelines and recent activity the person is a 20px initials badge at the end of the entry's meta line.
