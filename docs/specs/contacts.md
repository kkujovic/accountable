# Spec: Contacts

The people we deal with, including leads and customers. Part of [the spec](../spec.md).

## Decisions

Concern 11. **A contact's timeline follows the main contact.** It is worked out when it's shown, from the deals where they are the main contact now.

## Requirements

- **C1** Fields: first name (required), last name (required), email (must look like an email address), phone, job title, organization (optional, since a lead may come before we know their company), status (lead, qualified or customer; required, default lead).
- **C2** The table shows name, organization, job title, email, phone and status. Search covers name, organization name, job title, email and phone.
- **C3** A status filter above the table: All, Leads, Qualified, Customers, each with its count. The filter is kept in the URL (`/contacts?status=lead`). "Add contact" starts with the filtered status.
- **C4** The contact page shows their details, their organization (linked), the deals where they're the main contact, their timeline, and who added and last changed the contact (U8).
- **C5** The timeline shows, newest first: activities logged on the contact, activities logged on deals where they're the main contact, and stage changes of those deals. Entries from a deal name it.
- **C6** Deleting a contact deletes the activities logged on that contact. Deals where they were the main contact keep going with no main contact.

## Data model

**contacts**

| Column | Type | Notes |
| --- | --- | --- |
| first_name, last_name | text | required |
| email, phone, job_title | text | nullable |
| organization_id | int → organizations | nullable, `ON DELETE SET NULL` |
| status | text | `lead`, `qualified` or `customer` (check constraint) |
| created_by, updated_by | text → users | see [accounts](accounts.md) |

## API

| Method and path | Purpose |
| --- | --- |
| `GET /contacts?status=` | All, or by status, with organization name |
| `GET /contacts/status-counts` | Counts for the status filter |
| `POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | CRUD. `GET` includes organization and deals, and who added and last changed it |
| `GET /contacts/{id}/timeline` | Activities and stage changes per C5, newest first |
| `GET /contacts/{id}/delete-impact` | Counts of activities deleted and deals left with no main contact |
