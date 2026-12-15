# Spec: General

What applies across the whole app: navigation, saving, tables, forms, money, dates, the app frame and dark mode. Part of [the spec](../spec.md).

## Decisions

Concern 12. **Search and sort happen in the browser.** The list endpoints return every row. The table component is kept apart from data loading, so it can move to server-side paging without changing the screens.

Concern 13. **Currency.** Money is in US dollars, shown as `$125,000`, and the `$` counts as the currency. Large totals add "USD" after the figure.

Concern 15. **Today.** "Today" and month boundaries come from the computer's local date. Close dates and follow-up dates are plain dates. Times (when an activity happened, when a stage changed) are stored in UTC and shown in local time.

Concern 16. **Dark mode.** Light is the default, and a switch in the sidebar turns dark mode on. The device's own light or dark setting is not followed. The choice is kept in the browser's local storage, not in the database, so each browser has its own and `npm run seed` leaves it alone. Filled colors and the text on them are the same in both modes, except Negotiation: Midnight would be hard to see on a black panel, so in dark mode it is Sea Mist with Midnight text.

## Requirements

- **G1** The five sections are reached from a sidebar: Dashboard (the landing page at `/`), Organizations, Contacts, Deals and Pipeline. An address that matches nothing, or a record that doesn't exist, shows a "Not found" page with a link back to the dashboard.
- **G2** Every change is saved to the database at once, and committed before the server replies. It's still there after a browser refresh and after the app restarts.
- **G3** The Organizations, Contacts and Deals tables have a search box, sortable columns (click a heading to sort, click again to reverse; empty values sort last), an Add button above, and Edit and Delete on each row. Clicking a row (outside its buttons) or pressing Enter on it opens the record's page. An empty search result names the search and offers to clear it.
- **G4** Every Delete asks first. The confirmation names the record and, for an organization, contact or deal, says what happens to linked records, with counts, for example: "Acme Corp has 4 contacts and 3 deals. They will be kept, with no organization."
- **G5** Forms check their fields before saving and show a message beside any field that's wrong, including errors the server returns. A failed save shows an error message and keeps what the user typed.
- **G6** Successful saves and deletes show a short confirmation toast.
- **G7** Money is in US dollars, whole dollars on screen, stored as integer cents.
- **G8** Light and dark mode (Concern 16), for a laptop or desktop screen at least 1280px wide, in Google Chrome.
- **G9** No console errors in normal use.
- **G10** The API answers only requests addressed to `localhost` or `127.0.0.1`, so a web page can't reach the data through DNS rebinding. There is no sign-in.
- **G11** A small switch labeled "Dark mode" sits at the bottom of the sidebar, below the Today card, on every page. It changes the whole app at once, including charts, dialogs, menus, tooltips, toasts and the browser's own controls (date pickers, checkboxes, scrollbars). It works with the keyboard, and screen readers hear whether it's on.
- **G12** The app starts in light mode and remembers the choice. After a reload or a restart it opens straight in the chosen mode, with no flash of the other one.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /summary` | The sidebar counts and the Today card figures |

## Screens

**App frame.** A 256px sidebar sitting on the page color, with no panel behind it. At the top, the Accountable wordmark and the tagline "Sales, kept in order" in italic Instrument Serif. Then the five sections, each with a Lucide icon and, for Organizations, Contacts, Deals and Pipeline, a count of its records (Pipeline counts open deals) in JetBrains Mono. The active section is a pill in the panel color with a Sea Green ink icon. At the bottom, a "Today" card in the panel color lists follow-ups overdue, follow-ups due today and late deals, the overdue and late counts in Raspberry ink. The follow-up lines link to the dashboard's follow-ups and the late deals line to the pipeline. Below the card is the "Dark mode" switch.

The main area has a page header: a small uppercase eyebrow line, the page title in Instrument Sans 30px, and a one-line summary under it in Instrument Serif with its figures in JetBrains Mono. The page's buttons sit on the right, rounded as pills. Content sits in panels (white in light mode, black in dark) with 18px rounded corners and no outline, separated by space, not lines.

**Tables (Organizations, Contacts, Deals).** One shared table component. Above it, the search box (filtering as you type) and, for Contacts, the status filter as segmented pills with counts. Headings show a sort arrow when sorted. Rows are 52px with a pale hover tint, numbers right-aligned in JetBrains Mono, and Edit and Delete as icon buttons that appear on row hover and keyboard focus. Long text ends in an ellipsis, with the full text on hover.

**Record pages.** A back link, then a header card with the record's name, key facts as label and value pairs, and Edit and Delete buttons. The organization page shows contacts and deals side by side below it. The contact and deal pages have linked records on the left and the timeline on the right, with "Log activity" at its top. Each timeline entry has a round type icon, the description, the type and time, the deal it came from if it came from elsewhere, and a follow-up pill with a done checkbox. Stage changes show as a smaller line with the two stage dots.

**Forms and dialogs.** Forms open in a dialog over the page, 520px wide, with labels above fields, required fields marked, and Cancel and Save at the bottom right. Organization and main contact are searchable selects. Delete confirmations are smaller dialogs with a Raspberry Delete button. The lost reason dialog has one text field with a character count, "Save reason" and "Skip".
