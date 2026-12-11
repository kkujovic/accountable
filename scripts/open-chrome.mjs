// Waits for the app to be up, then opens the dashboard in Google Chrome.
// Falls back to the default browser if Chrome can't be found.
import waitOn from "wait-on";
import open, { apps } from "open";

const port = process.env.FRONTEND_PORT ?? "5173";
const url = `http://localhost:${port}/`;

try {
  await waitOn({ resources: [`http-get://localhost:${port}/`, "http-get://127.0.0.1:8000/api/health"], timeout: 120_000 });
} catch {
  console.error(`Accountable didn't start within two minutes. Open ${url} yourself once it's up.`);
  process.exit(0);
}

try {
  await open(url, { app: { name: apps.chrome } });
  console.log(`Opened ${url} in Google Chrome.`);
} catch {
  await open(url);
  console.log(`Google Chrome wasn't found, so ${url} opened in your default browser.`);
}
