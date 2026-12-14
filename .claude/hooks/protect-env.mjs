// Claude Code PreToolUse hook: refuses any edit to .env (and .env.local and the like, but not
// .env.example). Exit code 2 blocks the tool call and shows the agent what is written to stderr.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

const ENV_FILE_NAME = /^\.env(?!\.example$)(\..+)?$/i;
// A shell command can write a file in too many ways to list, so any mention of the name blocks it.
const ENV_IN_COMMAND = /(?<![\w.])\.env(?!\.example(?![\w.-]))(?![\w-])/i;
const BLOCK_EXIT_CODE = 2;

const { tool_input: toolInput } = JSON.parse(readFileSync(0, "utf8"));

if (editsEnvFile(toolInput)) {
  process.stderr.write(
    "Blocked: .env holds secrets and only the user edits it. Ask them to make this change. " +
      "If this was a shell command that only mentions the name, leave the name out.\n",
  );
  process.exitCode = BLOCK_EXIT_CODE;
}

function editsEnvFile({ file_path, notebook_path, command }) {
  if (command !== undefined) return ENV_IN_COMMAND.test(command);
  const filePath = file_path ?? notebook_path;
  return filePath !== undefined && isEnvFile(filePath);
}

// Also follows a link, so that a differently named link to .env is caught.
function isEnvFile(filePath) {
  const targets = existsSync(filePath) ? [filePath, realpathSync(filePath)] : [filePath];
  return targets.some((target) => ENV_FILE_NAME.test(path.basename(target)));
}
