// Claude Code Stop hook: runs the quick checks when the agent finishes a turn. Exit code 2 keeps
// the agent working and hands it whatever is written to stderr.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const CHECK_COMMAND = "npm run check:quick";
// The failure is at the end of the output, and Claude Code cuts off long hook messages.
const MAX_FEEDBACK_CHARS = 8000;
const MAX_OUTPUT_BYTES = 10 * 1024 * 1024;
const BLOCK_EXIT_CODE = 2;

const { stop_hook_active: isContinuingAfterBlock } = JSON.parse(readFileSync(0, "utf8"));

// Block once only: when the agent finishes again after a block, let it stop, so it can't loop.
if (!isContinuingAfterBlock) runChecks();

function runChecks() {
  const result = spawnSync(`${CHECK_COMMAND} 2>&1`, {
    cwd: process.env.CLAUDE_PROJECT_DIR,
    shell: true,
    encoding: "utf8",
    maxBuffer: MAX_OUTPUT_BYTES,
  });
  if (result.status === 0) return;

  const output = (result.stdout ?? "").slice(-MAX_FEEDBACK_CHARS);
  process.stderr.write(`\`${CHECK_COMMAND}\` failed. Fix it before you finish.\n\n${output}`);
  process.exitCode = BLOCK_EXIT_CODE;
}
