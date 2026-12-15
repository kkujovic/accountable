# Spec: Search

The search box in the top bar, which finds any organization, contact or deal from any page. The search boxes above the tables (G3) and the board (P10) are separate and unchanged. Part of [the spec](../spec.md).

## Decisions

Concern 19. **The top bar's search runs on the server.** Unlike the tables' search (Concern 12), it looks across all three kinds of record from any page, so the server does it and returns only the few matches shown. Matching ignores case for every letter, accented ones included, and must give the same results on SQLite and Postgres. SQLite's own `lower()` and `LIKE` fold only A to Z, so the backend can't simply hand case to the database: the plan says how it gets the same results on both. The characters `%` and `_` in a search are matched as themselves.

## Requirements

- **F1** A search box sits at the left of the top bar on every page, with a Lucide search icon and the placeholder "Search organizations, contacts and deals".
- **F2** Typing finds organizations by name, contacts by first name, last name or full name ("Ana Ruiz"), and deals by name, wherever the typed text appears in the name, in any case. Spaces at either end are ignored. An empty box shows no list.
- **F3** Results drop down under the box as you type, grouped under the headings Organizations, Contacts and Deals, with up to 5 in each group. Within a group, names that start with the search come first, then the rest, each part in alphabetical order. Groups with no match are left out. With no match at all, the list says No matches for "…" with the search in it.
- **F4** Each result shows the name with the matched part in semibold, and a second line: for an organization its industry, for a contact their organization, for a deal its organization and its stage with the stage's dot.
- **F5** The arrow keys move through the results, across the groups, and Enter opens the highlighted one. The first result is highlighted as results arrive, so typing and pressing Enter opens it. A click opens a result too. Opening a result clears the box and closes the list. Escape closes the list, and a second Escape clears the box. Clicking elsewhere closes the list.
- **F6** The list follows the combobox pattern for screen readers: the box says whether the list is open, the highlighted result is announced, and so is the number of results.
- **F7** Results update as you type without flicker: the previous results stay until the new ones arrive, and a slow reply to an older search never replaces a newer one.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /search?q=` | Up to 5 organizations, contacts and deals matching `q` (F2, F3), each with what F4 shows. `q` is required, 1 to 100 characters after trimming |

## Screen

**Search box and results.** The box is 400px wide, 40px high and rounded as a pill, in the panel color, with no outline. The list opens under it, as wide as the box or wider, in the panel color with 14px corners and a shadow, up to 480px high. Group headings are small uppercase `ink-muted` labels. Each result is a row with a Lucide icon for its kind (Building2, User, Handshake), the name and the second line in `ink-muted`. The highlighted row has the `soft` background.
