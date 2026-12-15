// Claude Code PreToolUse hook for the reviewer subagent: lets a Bash command run only if every part
// of it is a read-only command (git diff, git log, grep and the like). Exit code 2 blocks the call
// and shows the agent what is written to stderr.
import { readFileSync } from "node:fs";

const BLOCK_EXIT_CODE = 2;
const READ_ONLY_COMMANDS = new Set([
  "grep",
  "rg",
  "ls",
  "cat",
  "head",
  "tail",
  "wc",
  "sort",
  "uniq",
  "diff",
  "stat",
  "file",
  "tree",
  "pwd",
]);
const READ_ONLY_GIT = new Set([
  "diff",
  "log",
  "show",
  "status",
  "blame",
  "ls-files",
  "rev-parse",
  "rev-list",
  "merge-base",
  "shortlog",
  "grep",
  "cat-file",
  "diff-tree",
  "name-rev",
]);
// Substitution, redirection to a file and options that write a file or run another program.
const UNSAFE =
  /\$\(|`|<\(|>(?!\s*\/dev\/null)(?!&)|--output\b|--ext-diff|--textconv|-exec\b|--pre\b/;

const { tool_input: toolInput } = JSON.parse(readFileSync(0, "utf8"));
const problem = findProblem(String(toolInput.command ?? ""));

if (problem) {
  process.stderr.write(
    `Blocked: ${problem}. The reviewer only runs read-only commands: git diff, git log, git show, ` +
      "git status, git blame, git ls-files, grep, rg, ls, cat, head, tail, wc, sort, uniq, diff.\n",
  );
  process.exitCode = BLOCK_EXIT_CODE;
}

function findProblem(command) {
  if (UNSAFE.test(command))
    return "the command substitutes, redirects output or writes a file";
  for (const part of command.split(/\|\||&&|[|;\n]/)) {
    const [name, subcommand] = part.trim().split(/\s+/);
    if (!name) continue;
    if (
      name === "git"
        ? !READ_ONLY_GIT.has(subcommand)
        : !READ_ONLY_COMMANDS.has(name)
    ) {
      return `"${part.trim()}" is not on the read-only list`;
    }
  }
  return undefined;
}
