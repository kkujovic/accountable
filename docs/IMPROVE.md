# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks and ui-check caught, and what the hosted services' own advisors report (for Supabase, its security advisors, through the Supabase MCP server). The review only reports, so first record its findings under "Review findings" in docs/STATUS.md, with what was fixed and what is still open. Corrections and check failures are in your session logs for this project (Claude Code: `~/.claude/projects/`, one JSONL file per session). Each line carries a `gitBranch` field, so take the sessions on this change's branch, and read the person's messages and your own final replies first; searching the tool output for "failed" mostly finds files that mention the word. A hook refuses any shell command that names the env file, even in a pattern, so write a log-reading script with the file tools and leave that name out of the command.
2. For a mistake that has happened twice (on this change, or once before: see "Seen once" below and the review findings in docs/STATUS.md), add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Add a mistake seen only once to "Seen once", and take it out when it gets its correction.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- Dark mode: a guard test covered less than its rule. `tokens.test.ts` lets `fill="white"` and `bg-gray-100` through.
- Dark mode: a question the plan left for the person (placeholder contrast) was still unanswered at review.
- Dark mode: running the screenshot test again rewrote tracked screenshots and left uncommitted changes.
- Multi-user: new fields added to an existing layout ("Added by" and "Last changed by" in the record header's grid) squeezed every column and clipped the names. The unit and end-to-end tests passed; ui-check caught it.
- Multi-user: while checking the app, an agent stopped the person's own running dev servers by matching process names. Stop only the processes you started, by their process ids.
