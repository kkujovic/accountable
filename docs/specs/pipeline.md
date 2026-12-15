# Spec: Pipeline

The deals as cards on a board, one column per stage. Part of [the spec](../spec.md).

## Decisions

Concern 7. **Board size.** All six columns are shown and each scrolls on its own. The board scrolls sideways below 1440px wide. Won and Lost show every closed deal.

## Requirements

- **P1** A board with six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **P2** An open deal's card shows the deal name, organization, value, probability, close date, main contact, and the Late banner if late. A Won or Lost card is compact: name, value, organization and close date, and for Lost its reason if it has one. Clicking a card, or pressing Enter on it, opens the deal page.
- **P3** Drag a card to another column to change its stage. Drag it within a column to change its place. A card can be dropped anywhere in a column and stays exactly where it was dropped, after a refresh and a restart. Everyone sees the same order. The board shows other people's moves when it next refetches; it doesn't update live.
- **P4** Moving to Won or Lost on the board applies D9–D11. "Save reason" waits until the move is saved, and the reason dialog closes if the move fails.
- **P5** The board's header shows the number, total value and expected revenue of the open deals (New to Negotiation). Each column's header shows its deal count and total value, and for open stages its expected revenue. Won and Lost are marked "all time".
- **P6** Every figure on the board updates the moment a card is dropped, before the server replies. If the save fails, the card goes back and an error toast says so.
- **P7** Each open stage's column has an "Add deal" button that opens the deal form with that stage set. A new deal goes to the top of its column, wherever it was created.
- **P8** A deal whose stage changes anywhere other than the board (the edit form) goes to the top of its new column.
- **P9** The board can be used with the keyboard: Space picks up a card, the arrows move it (Left and Right go to the next column, at the same place), Space drops it and Escape cancels. Each step is announced to screen readers.
- **P10** A search box filters the cards by deal name, organization or main contact. Header figures still cover every deal. A card dropped while searching lands just before the card it was dropped above, or just after the last one shown.

## API

| Method and path | Purpose |
| --- | --- |
| `POST /deals/{id}/move` | Body `{stage, index}`: moves the deal to place `index` in `stage`'s column and renumbers both columns in one transaction. Applies D8–D12 if the stage changed |
| `GET /pipeline` | Deals grouped by stage in position order, with column totals and board totals |

## Screen

**Pipeline.** The header gives the open total and expected revenue, with "Add deal" on the right and the search box below. One header per column: arrow-shaped for the four open stages, so they read as a flow, and rounded for Won and Lost, each a pale tint of its stage color. Won and Lost columns are a little narrower. Under each open stage's header, an "Add deal" button, then the cards, straight on the page with no column background or visible scrollbar. An open deal's card is a panel with 14px corners: name, organization, value in JetBrains Mono at 19px, a probability bar in the stage color, then the main contact's initials and name and the close date. A late card has a "Late by N days" banner in Raspberry tint. A lost reason is in italic Instrument Serif. A dragged card lifts with a larger shadow and a slight tilt, and a Cerulean outlined gap opens where it will land.
