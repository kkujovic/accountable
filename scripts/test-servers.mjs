// Starts one backend, one Vite server and one stand-in for OpenRouter for each Playwright worker,
// all at once. Playwright's own webServer list starts them one after another, at about 1.4s each.

import { mkdirSync } from "node:fs";
import path from "node:path";

import { ROOT, isReady, localEnv, runSync, start } from "./setup.mjs";
import { READY, stackFor } from "./test-plan.mjs";

const WAIT_MS = 60_000;

const vite = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
const workers = Number(process.env.ACCOUNTABLE_TEST_WORKERS);
const slot = Number(process.env.ACCOUNTABLE_TEST_SLOT);
const servers = [];

function stopEverything(message) {
  console.error(message);
  for (const { child } of servers) child.kill();
  process.exit(1);
}

// Servers sharing an empty cache would all try to fill it, so it's filled first.
if (runSync(process.execPath, [vite, "optimize", "frontend", "--logLevel", "warn"]).status !== 0) {
  stopEverything("Couldn't prepare the frontend for the tests.");
}

for (let index = 0; index < workers; index += 1) {
  const stack = stackFor({ slot, worker: index, database: process.env.ACCOUNTABLE_DB });
  mkdirSync(path.dirname(stack.database), { recursive: true });
  const env = {
    ...localEnv(),
    ACCOUNTABLE_DB: stack.database,
    ACCOUNTABLE_WEB_PORT: String(stack.webPort),
    ACCOUNTABLE_API_PORT: String(stack.apiPort),
  };
  const apiPort = String(stack.apiPort);
  const standIn = `http://127.0.0.1:${stack.standInPort}`;
  // The Copilot's settings go to the backend alone, with a made-up key that only the stand-in sees.
  const backendEnv = { ...env, OPENROUTER_API_KEY: "a made-up key for the tests", ACCOUNTABLE_OPENROUTER_URL: standIn };
  const backend = [
    "run",
    "--no-sync",
    "uvicorn",
    "accountable.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    apiPort,
    "--log-level",
    "warning",
  ];
  servers.push(
    { url: `${standIn}/`, child: start(process.execPath, ["e2e/openrouter.ts", String(stack.standInPort)], { env }) },
    { url: `http://127.0.0.1:${apiPort}/api/meta`, child: start("uv", backend, { env: backendEnv }) },
    {
      url: `http://127.0.0.1:${stack.webPort}/`,
      child: start(process.execPath, [vite, "frontend", "--logLevel", "warn"], { env }),
    },
  );
}

for (const { child, url } of servers) {
  child.on("exit", () => stopEverything(`The test server for ${url} stopped. Is something else using that port?`));
}

async function isUp(url) {
  try {
    return isReady(await fetch(url));
  } catch {
    return false;
  }
}

async function waitFor(url) {
  const deadline = Date.now() + WAIT_MS;
  while (!(await isUp(url))) {
    if (Date.now() > deadline) stopEverything(`The test server for ${url} didn't start in time.`);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

await Promise.all(servers.map(({ url }) => waitFor(url)));
console.log(READY);
