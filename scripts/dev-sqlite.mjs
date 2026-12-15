// npm run dev:sqlite (S9): npm run dev on the local SQLite file, data/accountable.db, even when
// .env sets DATABASE_URL. Sign-in still goes through Supabase Auth, so .env needs SUPABASE_URL and
// SUPABASE_PUBLISHABLE_KEY. The file is kept between runs; a new one gets the sample data (S1).
// Same ports as npm run dev (8000 and 5173), so the two can't run at once.
// An empty DATABASE_URL in the environment overrides .env, and the backend treats it as unset.
// It's set here in Node, not in the shell, so this works on Windows too.
import { fileURLToPath } from "node:url";
import concurrently from "concurrently";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

const { result } = concurrently(
  [
    {
      name: "api",
      command: "uv run uvicorn accountable.main:app --port 8000",
      env: { DATABASE_URL: "" },
      prefixColor: "cyan",
    },
    { name: "web", command: "npm -w frontend run dev", prefixColor: "green" },
    { name: "open", command: "node scripts/open-chrome.mjs", prefixColor: "gray" },
  ],
  { cwd: repoRoot, killOthersOn: ["failure"] },
);

result.then(
  () => process.exit(0),
  () => process.exit(1),
);
