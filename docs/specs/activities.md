# Spec: Activities

Notes, calls and emails on a contact or deal, with follow-ups. Part of [the spec](../spec.md).

## Requirements

- **A1** Fields: type (note, call or email; required), the contact or the deal it relates to (exactly one, set by where it's logged from and fixed afterwards), description (required), when it happened (required, defaults to now, not in the future, with a minute's allowance for clock drift), follow-up date (optional), done (only with a follow-up date, default not done). Clearing the follow-up date clears done.
- **A2** "Log activity" on a contact page and a deal page opens the activity form.
- **A3** Activities in a timeline can be edited and deleted (with confirmation). A follow-up in a timeline shows its date and a checkbox to mark it done or open again. Each activity shows who logged it (U8). Marking a follow-up done or open again is a change, so it sets who last changed the activity (U7).
- **A4** Timelines are newest first, by when the activity happened, mixed with stage changes by when they happened.

## Data model

**activities**

| Column | Type | Notes |
| --- | --- | --- |
| type | text | `note`, `call`, `email` |
| contact_id | int → contacts | nullable, `ON DELETE CASCADE` |
| deal_id | int → deals | nullable, `ON DELETE CASCADE` |
| description | text | required |
| occurred_at | timestamp | required |
| follow_up_date | date | nullable |
| follow_up_done | boolean | default false |
| created_by, updated_by | text → users | see [accounts](accounts.md) |

A check constraint makes exactly one of `contact_id` and `deal_id` set.

## API

| Method and path | Purpose |
| --- | --- |
| `POST /activities`, `GET/PATCH/DELETE /activities/{id}` | CRUD. Each activity, here and in timelines, includes who added and last changed it |
