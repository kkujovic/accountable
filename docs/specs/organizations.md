# Spec: Organizations

The companies we do business with. Part of [the spec](../spec.md).

## Requirements

- **O1** Fields: name (required), website, industry, notes.
- **O2** The table shows name, industry, website, number of contacts, number of open deals and open value. Search covers name, industry and website. The page header gives the open value across all organizations.
- **O3** The organization page shows its details (the website opens in a new tab), its contacts, and its deals with stage, value and close date (latest close date first), with buttons to add a contact or a deal already linked to it. It shows who added it and who last changed it (U8).
- **O4** Deleting an organization keeps its contacts and deals and leaves them with no organization.

## Data model

**organizations**

| Column | Type | Notes |
| --- | --- | --- |
| name | text | required |
| website | text | nullable |
| industry | text | nullable |
| notes | text | nullable |
| created_by, updated_by | text → users | see [accounts](accounts.md) |

## API

| Method and path | Purpose |
| --- | --- |
| `GET /organizations` | All, with contact count, open deal count and open value |
| `POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | CRUD. `GET` includes its contacts and deals, and who added and last changed it |
| `GET /organizations/{id}/delete-impact` | Counts for the delete dialog |
