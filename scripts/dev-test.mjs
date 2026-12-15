// npm run dev:test (S7): the app in test mode, for ui-check and for looking around without a
// Supabase account. The backend stands in for Supabase Auth (U12), ignores .env, and uses its
// own database, data/ui.db, deleted here so each start has fresh sample data. Same ports as
// npm run dev (8000 and 5173), so the two can't run at once. Sign in as riley@test.local with
// the password test-password.
// The variables are set here in Node, not in the shell, so this works on Windows too.
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import concurrently from "concurrently";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const database = "data/ui.db";

for (const suffix of ["", "-journal", "-wal", "-shm"]) {
  rmSync(new URL(`../${database}${suffix}`, import.meta.url), { force: true });
}

const { result } = concurrently(
  [
    {
      name: "api",
      command: "uv run uvicorn accountable.main:app --port 8000",
      env: { ACCOUNTABLE_TEST_MODE: "1", ACCOUNTABLE_DB: database },
      prefixColor: "cyan",
    },
    { name: "web", command: "npm -w frontend run dev", prefixColor: "green" },
  ],
  { cwd: repoRoot, killOthersOn: ["failure", "success"] },
);

result.then(
  () => process.exit(0),
  () => process.exit(1),
);
