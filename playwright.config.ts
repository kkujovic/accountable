import { defineConfig } from "@playwright/test";

const BACKEND_PORT = 8100;
const FRONTEND_PORT = 5273;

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
