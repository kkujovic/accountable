// npm run dev (S5) and npm run dev:test (S7): the local copy, on SQLite, with the backend's
// stand-in for Supabase Auth (U12). Neither can reach Supabase: the backend runs in test mode,
// which ignores the shared app's settings, and they're left out of its environment as well (R2).
// Sign in as riley@test.local with the password test-password.
//
// npm run dev keeps its data in data/accountable.db between runs and opens Chrome.
// npm run dev:test (--test) starts from fresh sample data in data/ui.db each time, for ui-check.
// Both use ports 8000 and 5173, so only one runs at a time.
// The variables are set here in Node, not in the shell, so this works on Windows too.
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import concurrently from "concurrently";

// The shared app's settings (backend/accountable/config.py). Windows ignores case in names.
const SHARED_SETTINGS = new Set(["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]);

// concurrently starts each command with process.env plus its own env, so take them out here.
for (const name of Object.keys(process.env)) {
  if (SHARED_SETTINGS.has(name.toUpperCase())) delete process.env[name];
}

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const fresh = process.argv.includes("--test");
const database = fresh ? "data/ui.db" : "data/accountable.db";

if (fresh) {
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    rmSync(new URL(`../${database}${suffix}`, import.meta.url), { force: true });
  }
}

const commands = [
  {
    name: "api",
    command: "uv run uvicorn accountable.main:app --port 8000",
    env: { ACCOUNTABLE_TEST_MODE: "1", ACCOUNTABLE_DB: database },
    prefixColor: "cyan",
  },
  { name: "web", command: "npm -w frontend run dev", prefixColor: "green" },
];
if (!fresh) {
  commands.push({ name: "open", command: "node scripts/open-chrome.mjs", prefixColor: "gray" });
}

const { result } = concurrently(commands, {
  cwd: repoRoot,
  // With --test, ui-check wants both servers or neither. npm run dev keeps them running after
  // the script that opens Chrome finishes.
  killOthersOn: fresh ? ["failure", "success"] : ["failure"],
});

result.then(
  () => process.exit(0),
  () => process.exit(1),
);
