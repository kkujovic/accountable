// npm start (R5): the shared app on this computer, against Supabase. Builds the frontend, then
// runs one server on port 8000 that serves both the API and the built app, as on Render.
// The backend never reads .env (R1): this script does, and hands it the three shared settings,
// each from the shell where it's set there and from .env otherwise. It refuses to start without
// all three, so it never falls back to the local copy.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const SHARED_SETTINGS = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const shell = process.platform === "win32";

const envFile = new URL("../.env", import.meta.url);
const fromFile = existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {};
const settings = {};
for (const name of SHARED_SETTINGS) {
  // A blank value counts as missing.
  const value = [process.env[name], fromFile[name]].find((candidate) => candidate?.trim());
  if (value) settings[name] = value.trim();
}
const missing = SHARED_SETTINGS.filter((name) => !settings[name]);
if (missing.length > 0) {
  console.error(
    `npm start needs ${missing.join(", ")}. Add them to .env, as docs/STATUS.md explains, ` +
      "and try again. For the local copy on SQLite, run npm run dev.",
  );
  process.exit(1);
}

const build = spawnSync("npm", ["-w", "frontend", "run", "build"], {
  cwd: repoRoot,
  stdio: "inherit",
  shell,
});
if (build.status !== 0) process.exit(build.status ?? 1);

// Never test mode here: that would be the local copy.
const env = { ...process.env, ...settings };
delete env.ACCOUNTABLE_TEST_MODE;

console.log("\nAccountable is at http://localhost:8000\n");
const server = spawn("uv", ["run", "uvicorn", "accountable.main:app", "--port", "8000"], {
  cwd: repoRoot,
  stdio: "inherit",
  shell,
  env,
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
