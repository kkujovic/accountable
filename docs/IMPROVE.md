# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. The review only reports, so first record its findings under "Review findings" in docs/STATUS.md. Corrections and check failures are in your session logs for this project (Claude Code: `~/.claude/projects/`).
2. For a mistake that has happened twice (on this change, or once before: see "Seen once" below and the review findings in docs/STATUS.md), add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Add a mistake seen only once to "Seen once", and take it out when it gets its correction.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- Dark mode: the switch's behavior when local storage is blocked was in the plan and the code, but not in `docs/spec.md`.
- Dark mode: a guard test covered less than its rule. `tokens.test.ts` lets `fill="white"` and `bg-gray-100` through.
- Dark mode: a question the plan left for the person (placeholder contrast) was still unanswered at review.
- Dark mode: running the screenshot test again rewrote tracked screenshots and left uncommitted changes.
