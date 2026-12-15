import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const BACKEND_PORT = 8100;
const FRONTEND_PORT = 5273;
// Riley Tester's session, saved once by auth.setup.ts and reused by the signed-in tests (U12).
// Outside the repo, so the secret scan never finds the stand-in's tokens.
export const SIGNED_IN_STATE = join(tmpdir(), "accountable-e2e", "riley.json");

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    channel: "chrome",
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "signed-in",
      dependencies: ["setup"],
      testIgnore: /sc10-sign-in\.spec\.ts/,
      use: { storageState: SIGNED_IN_STATE },
    },
    { name: "signed-out", testMatch: /sc10-sign-in\.spec\.ts/ },
  ],
  webServer: [
    {
      command: `uv run uvicorn accountable.main:app --port ${BACKEND_PORT}`,
      url: `http://127.0.0.1:${BACKEND_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ACCOUNTABLE_DB: "data/e2e.db", ACCOUNTABLE_TEST_MODE: "1" },
    },
    {
      // Vite refuses a second dev server for the same project unless told; this one is the tests'
      // own (port 5273, its own database), so npm test also works while npm run dev is running.
      command: "npm -w frontend run dev -- --bypass-lock",
      url: `http://localhost:${FRONTEND_PORT}/`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { BACKEND_PORT: String(BACKEND_PORT), FRONTEND_PORT: String(FRONTEND_PORT) },
    },
  ],
});
