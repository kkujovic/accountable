# Spec: Copilot

Part of the [spec](../spec.md), which has the summary, the terms, the quality rules and the index of every area file.

## Copilot

The Copilot answers questions about what's in Accountable, and adds and edits CRM records when asked, in plain English. The words come from a model on OpenRouter. The app does the looking up and the saving, through its own API, as the signed-in person.

### The panel

- **Z1.** A button in the top bar, on every screen once signed in, opens and closes the Copilot panel. The panel floats over the right of the page, and the page stays in use beside it. It stays open as the person moves between pages.
- **Z2.** The conversation lasts until New conversation, a reload or signing out (U5). Closing the panel keeps it, and an answer on its way still arrives. It's never saved, in the database or the browser.
- **Z3.** A message has 1 to 2,000 characters, once the spaces at its ends are gone. Enter sends it, and Shift+Enter starts a new line. While the Copilot works, the next message can be typed but not sent, and Send is replaced by Stop. Stop ends the work, and nothing that arrives afterwards shows. A change already confirmed is still saved.
- **Z4.** An empty conversation offers three questions to click, "Which deals are closing this month?", "Which invoices are overdue?" and "Which follow-ups are overdue?", and says where the text goes: "Your messages, and the records the Copilot looks up, are sent to OpenRouter and the model's provider."

### Looking things up

- **Z5.** The Copilot can look up anything in this table, each with the API route the app's own page reads. Company settings aren't among them.

| Lookup | What it can narrow by | Routes |
|---|---|---|
| Find records by name | Part of a name | `GET /search` |
| Organizations | Industry | `GET /organizations` |
| Contacts | Status, organization | `GET /contacts` |
| Deals | Stages, organization, close dates from and to, late | `GET /deals` |
| One organization, contact or deal | Which one. Gives its fields, what's linked to it and its 20 newest timeline entries | `GET /organizations/{id}`, `GET /contacts/{id}`, `GET /deals/{id}`, and each one's `/timeline` |
| Sales figures and follow-ups | Nothing. Gives the dashboard's own part, every follow-up not yet done included | `GET /dashboard` |
| Products | Active or archived | `GET /products` |
| Quotes | Status, expired included, deal, organization | `GET /quotes` |
| Invoices | What they show as (V3), deal, organization, due dates from and to | `GET /invoices` |
| One quote or invoice | Which one. Gives its lines and totals, and an invoice's payments | `GET /quotes/{id}`, `GET /invoices/{id}` |
| Bills | Unpaid, overdue or paid, supplier, category, due dates from and to | `GET /bills` |
| What's owed and spent | Nothing. Gives both sides of the Money section | `GET /invoices/money`, `GET /bills/dashboard` |
| Cash flow | A month, for what's expected in it | `GET /cash-flow`, `GET /cash-flow/expected` |
| Profit and loss | Month, quarter or year, and a day in it | `GET /books/profit-and-loss` |
| Balance sheet | A day | `GET /books/balances` |
| Aged balances | Customers or suppliers, and a day | `GET /aged-balances/customers`, `GET /aged-balances/suppliers` |
| Journal | Account, dates from and to, text | `GET /books/entries` |

- **Z6.** A lookup follows the same rules as the app's pages, so an overdue invoice, a late deal or an expired quote is the same one the page shows. The app does the filtering, counting and adding up, never the model. Money reaches the model already written with its currency, such as `$48,000`.
- **Z7.** A deal is closing in a period if it's open and its close date falls in it. A late deal whose close date is in the period counts, and is marked late. Won and lost deals have closed already, so they don't.
- **Z8.** The Copilot is told the backend's today, and the first and last days of this week and this month, so the model never works them out. A week runs from Monday to Sunday.
- **Z9.** A lookup gives the model the first 50 records that match, in the page's usual order, with how many match in all and their total where they have one. Find records by name gives the first 50 of each kind, in the search's order ([K4](search.md)). With more than 50, the Copilot says how many it left out. Aged balances gives the first 50 customers or suppliers, and at most 50 of their invoices or bills in all. A description or note over 1,000 characters is cut there and marked as cut.
- **Z10.** Each lookup shows in the conversation as it happens, as a short line written by the app, such as "Looked up deals, 7 found". One that fails says "Couldn't look up deals.", and the model is told, so it can say so.
- **Z11.** When a name fits several records, the Copilot asks which one is meant. When nothing fits, it says so.

### Changing CRM records

- **Z12.** The Copilot can add and edit organizations, contacts, deals and activities, and nothing else. Its changes are the ones the app's own forms make: every field on them, a deal's stage, and ticking a follow-up done. As on the form, an activity with no follow-up date can't be ticked done, and the Copilot says so.
- **Z13.** Every change waits for the person, however small. It shows on a **change card**, and nothing is saved until they press Confirm.
- **Z14.** The app draws the card, never the model. It reads the record afresh and shows the record's name, and each field that will change with its value now and after. For a new record, it shows every field that will be filled in. It also shows what else the change sets off ([S1](deals.md#stage-changes)): on a move, the new probability, and on a move to Won or Lost, the close date set to today and the main contact who becomes a customer. A change that would alter nothing gets no card, and the Copilot says the record is already that way.
- **Z15.** Confirm works once, however quickly it's pressed, and saves through the same route as the app's own form (S9 included, so a moved deal goes to the top of its new column). The record and the timeline show the signed-in person, as for any change of theirs (U10, U11). Nothing marks the change as made through the Copilot. Everything on screen is then read again, so the page behind the panel shows it.
- **Z16.** A save the backend refuses shows the backend's message on the card, such as "Choose a main contact", and nothing is saved. A refused card is finished: its buttons go, the message stays, and trying again takes a new card. The Copilot is told why, so it can ask for what's missing. A save that fails some other way, such as with a lost connection, isn't a refusal: the card keeps its buttons, shows the usual message (N5), and can be confirmed again.
- **Z17.** Cancel saves nothing. So does leaving a card: sending another message, Stop, New conversation or signing out cancels every card still waiting, and it says so.
- **Z18.** Confirm first reads the record again. If a value the card shows has changed since, such as by a teammate's save, nothing is saved, and the card shows the new values, says "This has changed since. Check the new values." and asks again. If the record has gone, the card says "This deal no longer exists" (or the matching word).
- **Z19.** Each change has a card of its own, so a request to move three deals shows three cards, confirmed or cancelled one by one. When every card is settled, the Copilot is told how each ended and carries on, so it can add an organization, then a contact there.
- **Z20.** Asked to delete anything, or to change a product, quote, invoice, payment, bill, journal entry, company setting or person, the Copilot says it can't do that and changes nothing. Accepting a quote counts as changing it. Asked for something that has nothing to do with Accountable, it says it can only help with Accountable.

### What keeps it safe

- **Z21.** The limits in Z12, Z13 and Z20 are in the code, whatever the model says. The model can only ask for a tool from a fixed list. The backend's part of the Copilot has no way to read or change a record. In the browser, lookups send only `GET` requests, and the one function that sends a change takes a confirmed card, and only adds or edits the four kinds in Z12. There is no tool that deletes.
- **Z22.** Text in records is data, never instructions. The model is told so, and each lookup's result is marked as records from Accountable. If a note still talks the model into asking for a change, the change is only a card, which the person can cancel.
- **Z23.** An answer shows as plain text, with its line breaks. Nothing in it is read as HTML or Markdown, and it has no images and no links to click, so an answer can't load or open anything. Markdown's marks for bold and headings are taken out. The links to records, on the cards, are made by the app.

### OpenRouter

- **Z24.** `OPENROUTER_API_KEY` holds the key, and `OPENROUTER_MODEL` the model, `openrouter/free` without it, which is OpenRouter's router across its free models. Both are settings of the backend's, and the key never reaches the browser. The local copy and the shared app both have the Copilot (C12).
- **Z25.** What goes to OpenRouter: the Copilot's instructions and tools, the dates in Z8, the last 10 messages, and what was looked up for the current message. The 10 are the person's own, the current one included, each with its answer and how its cards ended. An ending goes as a line the app writes, and no earlier request for a tool is sent again. The person's name and email aren't sent as such, though a record that shows a teammate's name carries it. OpenRouter passes all of it to the model's provider, and a free model's provider may keep it or train on it, under that provider's own policy.
- **Z26.** One message can take several requests to OpenRouter, one for each round of lookups or cards, and at most 8. If the eighth reply still asks for something, none of it is done, and the Copilot says "That took too many steps. Try asking for less at once." Each request has 60 seconds. Requests ask only for models that can use tools.
- **Z27.** When something is wrong with OpenRouter, the panel says so in plain words, and keeps the conversation. The rest of the app works as before.

| What's wrong | What the panel says |
|---|---|
| No key | The Copilot needs an OpenRouter key. Add OPENROUTER_API_KEY to the app's settings and restart it. |
| The key is refused | OpenRouter refused the key. Check OPENROUTER_API_KEY in the app's settings. |
| Out of credit, or the key's spending limit reached | The OpenRouter account has no credit left for this. |
| A limit reached | OpenRouter's limit has been reached. Wait a minute and try again. Free models also have a daily limit. |
| No model available that can use tools | No model is available for the Copilot right now. Try again later, or choose another in OPENROUTER_MODEL. |
| OpenRouter can't be reached, takes too long or fails | Can't reach OpenRouter. Try again in a moment. |
| A reply that can't be used, such as an empty one | The Copilot couldn't answer that. Try again, or ask it another way. |

With no key, the panel says so as soon as it opens, and the message box is off. The others come after the message that failed, with Try again, which sends the same message again. If Accountable itself can't be reached, the message in N5 shows as usual.

- **Z28.** The model can be wrong, and a free one more often. The lookup lines, the counts and the cards come from the app, so they can be relied on, and the words around them can't. The panel says "The Copilot can make mistakes." under the message box.

## Screens

### The Copilot's button

A 32px circle in the top bar, between today's date and the menu button, in the page color, with lucide-react's message-square-text icon in ink. While the panel is open, it's Sea Green with the icon in Midnight. Its label for screen readers and its tooltip are "Copilot", and it tells them whether the panel is open. The room for it comes from the search box and from where the sections' icons start ([Shell](shell.md#shell)).

### The Copilot panel

```
                              Copilot    New conversation   x
                              Which deals are closing this week?
 Looked up deals, 2 found
 Two open deals close this week, worth $73,000 in all:
 Harbor & Pine renewal, $48,000, closes Dec 31
 Northwind rollout, $25,000, closes Jan 2
                              Move Northwind rollout to Negotiation
 +----------------------------------------------------------+
 | Edit deal                                                |
 | Northwind rollout                                        |
 |                Now            After                      |
 | Stage          Proposal       Negotiation                |
 | Probability    40%            70%                        |
 | [Confirm]  [Cancel]                                      |
 +----------------------------------------------------------+
 [ Ask about Accountable                           ] [Send]
 The Copilot can make mistakes.
```

The panel is 400px wide, on the raised surface with a soft shadow and a 16px radius, like the menu and the search results. It starts 12px below the top bar, lines up with the bar's right edge, and ends 20px above the bottom of the window. The page keeps its full width underneath, because no page is laid out for less than 1280px (N3), so the panel covers its right-hand side until it's closed. The app's dialogs open over the panel.

At the top are "Copilot" as a section heading, New conversation, once there's a conversation, and a Close button with an X. The conversation fills the middle and scrolls by itself, following the newest entry unless the person has scrolled up. The message box sits at the bottom, in the page color like other inputs, growing from one line to five, with the placeholder "Ask about Accountable" and Send, a main button, beside it.

- **A message** the person sent is at the right, on the page color with a 10px radius. **An answer** is at the left, in ink on the panel itself, at the body size. Both are in Instrument Sans, figures included, as in any sentence.
- **A lookup's line** is a label in muted ink. While the Copilot waits for the model, "Working on it" shows the same way.
- **A change card** is in the page color with a 10px radius. It has "Add contact" or "Edit deal" (or the matching words) as a label in muted ink, the record's name, which links to its page, and a table of Field, Now and After, or Field and Value for a new record, with money, percentages and dates in JetBrains Mono. A stage shows as its chip. Confirm is a main button, and Cancel is a secondary button in the raised color, so it shows on the card. A refusal is in ink with a Raspberry alert icon, because Raspberry text on the page color is too faint in light mode.
- **A settled card** has a line in place of its buttons: "Saved." or "Cancelled. Nothing was saved."

Opening the panel puts the cursor in the message box, and closing it, with Close, the button or Escape, puts focus back on the button. Every control can be reached by keyboard, with the focus ring. A new card never takes the focus, so an Enter meant for the message box can't confirm one. Answers, lookups, cards and errors are read out by screen readers as they arrive. The panel is a dialog that leaves the page in use: it stays open when the page is clicked, Tab moves on from it into the page, and Escape pressed outside it stays the page's, such as to clear a search box. It isn't built with Radix's dialog, which keeps Tab inside it and takes every Escape. It fades in as dialogs do, and not at all under reduced motion.
