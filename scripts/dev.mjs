// npm run dev: setup, port check, both servers, then the address.

import path from "node:path";

import { ROOT, copilotSettings, localEnv, readSettingsFile, setup, stopIfTaken, waitUntilReady } from "./setup.mjs";

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8765);
const READY_TIMEOUT_MS = 60_000;

setup();
await stopIfTaken(webPort);
await stopIfTaken(apiPort);

// Imported here, because setup() is what installs it on a first run.
const { default: concurrently } = await import("concurrently");

const copilot = copilotSettings(process.env, readSettingsFile());

// concurrently adds a command's own settings to this process's, so what the servers
// mustn't have is taken out of this process's first.
const local = localEnv();
for (const name of Object.keys(process.env)) if (!(name in local)) delete process.env[name];
process.env.ACCOUNTABLE_WEB_PORT = String(webPort);
process.env.ACCOUNTABLE_API_PORT = String(apiPort);

const node = JSON.stringify(process.execPath);
const vite = JSON.stringify(path.join(ROOT, "node_modules", "vite", "bin", "vite.js"));
const frontend = JSON.stringify(path.join(ROOT, "frontend"));

// concurrently runs each server through a shell. On Linux that shell stays in between,
// and a stop ends it at once, so this script would exit while a server still held its port.
// exec makes the shell become the server. Windows's cmd.exe has no exec.
const exec = process.platform === "win32" ? "" : "exec ";
const backend = `uv run --no-sync uvicorn accountable.main:app --host 127.0.0.1 --port ${apiPort} --log-level warning`;

// It passes Ctrl+C on to both servers, and stops one when the other ends.
const servers = concurrently(
  [
    // The backend alone gets the key, so Vite can never build it into the page.
    { command: `${exec}${backend}`, env: copilot },
    { command: `${exec}${node} ${vite} ${frontend} --logLevel warn` },
  ],
  { raw: true, killOthersOn: ["success", "failure"], cwd: ROOT },
);
servers.result.then(
  () => process.exit(0),
  () => process.exit(1),
);

const addresses = [`http://127.0.0.1:${apiPort}/api/meta`, `http://127.0.0.1:${webPort}/`];
if (await waitUntilReady(addresses, () => true, READY_TIMEOUT_MS)) {
  console.log(`\nAccountable is running at http://localhost:${webPort}`);
  console.log("Keep this window open while you use it. Press Ctrl+C to stop.\n");
} else {
  console.error("Accountable didn't start in time.");
  for (const command of servers.commands) command.kill("SIGTERM");
}
