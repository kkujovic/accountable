# Spec: Brand

The mockup, fonts, colors and visual rules. Part of [the spec](../spec.md).

## Decisions

Concern 1. **Stage colors.** The pipeline has six stages, and alerts need a color that doesn't look like a stage. New = Cerulean, Qualified = Marigold, Proposal = Coral, Negotiation = Midnight (Sea Mist in dark mode, Concern 16), Won = Sea Green, Lost = Slate (a muted Midnight). Raspberry is only for alerts (late, overdue, delete).

Concern 2. **Contrast.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that small text needs, and Sea Green and Marigold are too pale for text on white. Filled colors carry their text color only on elements at least 14px semibold. Small badges and colored text use a pale tint of the color behind a darker "ink" shade of it (see [Colors](#colors)).

Concern 3. **Fonts.** The three brand fonts are bundled with the app through the Fontsource packages, so nothing is loaded from the internet.

## Mockup

The design follows mockup C, Ledger (`docs/mockups/mockup-c.html` and `mockup-c.png`), with a smooth curve for the revenue chart. It shows light mode only; dark mode has the same layout in the dark colors under [Colors](#colors). The other mockups in that folder are rejected alternatives. Where the mockup and this spec differ, the spec wins. In particular the app has no "Late" or "Closing this month" chips above the board, no "Log activity" button on the dashboard, and stage bars in place of trend lines for open pipeline and expected revenue (the data model keeps no history of the pipeline). The mockup has no top bar, sign-in screen or user menu: those follow [general](general.md), [accounts](accounts.md) and [search](search.md), in the mockup's style.

Initials badges for people on the team (the signed-in person, and who added or changed a record) are filled like tooltips: Midnight with white initials in light mode, Sea Mist with Midnight initials in dark mode. That keeps them apart from a contact's initials on a pipeline card, which sit on `soft`, and from the stage colors. Everyone on the team gets the same color.

## Brand

The brand skill (`.claude/skills/brand/SKILL.md`) takes priority over any general design advice.

### Fonts

- Instrument Sans for headings, labels and body. Page titles 30px semibold, panel titles 16px semibold, body 14px.
- Instrument Serif for the sidebar tagline, the summary line under each page title, lost reasons and empty-state messages.
- JetBrains Mono for money, percentages, counts, dates in tables and IDs.

### Colors

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `page` | `#F0F4F5` | `#04232E` | Page background |
| `panel` | `#FFFFFF` | `#000000` | Panels, cards and dialogs |
| `soft` | `#F4F7F8` | `#10252E` | Form fields, row hover, chart tracks |
| `hairline` | `#EDF2F3` | `#1C2E36` | Lines between rows |
| `ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Text |
| `ink-muted` | `#53707A` | `#93A9B1` | Secondary text |
| `sea-green` | `#06D6A0` | same | Primary buttons (Midnight text), Won, revenue line |
| `sea-green-ink` | `#047A5B` | `#5CE6C0` | Sea Green text and links |
| `marigold` | `#FFC145` | same | Qualified, deals-won bars (Midnight text) |
| `marigold-ink` | `#8A5A00` | `#FFD27A` | Marigold text |
| `coral` | `#F78C6B` | same | Proposal (Midnight text) |
| `coral-ink` | `#B4502F` | `#FFAC93` | Coral text |
| `cerulean` | `#118AB2` | same | New, information, focus rings |
| `cerulean-ink` | `#0E7596` | `#6CC5E3` | Cerulean text and links |
| `raspberry` | `#EF476F` | same | Late, overdue, delete |
| `raspberry-ink` | `#C9284F` | `#FF8AA5` | Raspberry text |
| `negotiation` | `#073B4C` (white text) | `#CDD8DB` (Midnight text) | Negotiation |
| `slate` | `#5B7A85` | same | Lost (white text) |

Each color also has a tint for pill, badge and column header backgrounds, with its ink shade as the text. Tints are pale in light mode and deep in dark mode: Sea Green `#0B3D32`, Marigold `#40300A`, Coral `#46241A`, Cerulean `#0B3A4C`, Raspberry `#471828`, Negotiation `#2B3D44`, Lost `#1C2E36`.

A few things don't follow the table:

- Text on Sea Green, Marigold and Coral stays Midnight in dark mode.
- Delete buttons are `#C9284F` with white text in both modes.
- Tooltips and the selected status filter pill are Midnight with white text in light mode, and Sea Mist with Midnight text in dark mode.
- The backdrop behind a dialog is Midnight at 32% in light mode and black at 60% in dark mode.
- In dark mode, a list that opens over a dialog is `soft`, so it stands out from the black dialog.

In both modes, text on the page, a panel or a tint is at least 4.5:1. Text on a filled color follows Concern 2.

### Rules

- Panels are rounded with no outline. No border on one edge of a panel, no line across the top of the page.
- Gradients only for the area under the revenue line.
- Labels are short and plain: "Add deal", "Log activity", "Mark done". No exclamation marks.
- Money always shows its currency (Concern 13).
