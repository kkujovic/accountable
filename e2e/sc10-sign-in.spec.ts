// Criterion 10: signed out, every page shows the sign-in screen and every API route but
// /health and /config refuses. Signing in opens the page that was asked for, and a reload
// keeps you signed in. "Sign out" in the user menu returns to the sign-in screen with nothing
// of the session left, and a token the API refuses brings back the sign-in screen (U1-U5).
// This file runs in the signed-out project: each test starts with no session.
import type { Page } from "@playwright/test";
import { API, RILEY, test, expect } from "./fixtures";
import { signInAs } from "./helpers";

const ROUTES = ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/deals/1", "/contacts/2", "/nowhere"];

const signInHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "Sign in" });
const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test("signed out, every route shows the sign-in screen and fetches no data", async ({ page }) => {
  const dataRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") && url.pathname !== "/api/config") dataRequests.push(url.pathname);
  });

  for (const path of ROUTES) {
    await page.goto(path);
    await expect(signInHeading(page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
    await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
  }
  expect(dataRequests).toEqual([]);
});

test("every API route but /health and /config answers 401 without a token", async ({ playwright }) => {
  const anonymous = await playwright.request.newContext();
  const schema = await (await anonymous.get("http://127.0.0.1:8100/openapi.json")).json();
  const paths = Object.keys(schema.paths as Record<string, unknown>);
  let checked = 0;
  for (const path of paths) {
    if (["/api/health", "/api/config"].includes(path) || path.startsWith("/api/test/")) continue;
    for (const method of Object.keys(schema.paths[path] as Record<string, unknown>)) {
      const url = `http://127.0.0.1:8100${path.replace(/\{[^}]+\}/g, "1")}`;
      const response = await anonymous.fetch(url, { method, data: method === "get" ? undefined : {} });
      expect(response.status(), `${method} ${path}`).toBe(401);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(25);
  expect((await anonymous.get(`${API}/health`)).status()).toBe(200);
  expect((await anonymous.get(`${API}/config`)).status()).toBe(200);
  await anonymous.dispose();
});

test.describe("a wrong password", () => {
  test.use({ expectedConsoleErrors: [/status of 400/] });

  test("shows the message and keeps the email", async ({ page }) => {
    await page.goto("/");
    await signInAs(page, RILEY, "not-the-password");

    await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
    await expect(page.getByLabel("Email")).toHaveValue(RILEY.email);
    await expect(signInHeading(page)).toBeVisible();
  });
});

test("signing in opens the page that was asked for, and a reload keeps you signed in", async ({ page }) => {
  await page.goto("/deals/1");
  await signInAs(page, RILEY);

  await expect(title(page, "Fleet tracking pilot")).toBeVisible();
  await expect(page).toHaveURL(/\/deals\/1$/);

  await page.reload();
  await expect(title(page, "Fleet tracking pilot")).toBeVisible();
});

test("signing in at / lands on the dashboard", async ({ page }) => {
  await page.goto("/");
  await signInAs(page, RILEY);
  await expect(title(page, "Dashboard")).toBeVisible();
});

test("Sign out in the menu returns to the sign-in screen, and Back shows no records (U4)", async ({ page }) => {
  await page.goto("/deals/1");
  await signInAs(page, RILEY);
  await expect(title(page, "Fleet tracking pilot")).toBeVisible();
  await page.goto("/organizations");
  await expect(title(page, "Organizations")).toBeVisible();

  await page.getByRole("button", { name: `Account and settings for ${RILEY.name}` }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signInHeading(page)).toBeVisible();

  const asked: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && path !== "/api/config") asked.push(path);
  });
  await page.goBack();
  await expect(page).toHaveURL(/\/deals\/1$/);
  await expect(signInHeading(page)).toBeVisible();
  await expect(page.getByText("Fleet tracking pilot")).toHaveCount(0);

  await page.reload();
  await expect(signInHeading(page)).toBeVisible();
  await expect(page.getByText("Fleet tracking pilot")).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("signing out keeps the theme choice (U4, G12)", async ({ page }) => {
  await page.goto("/");
  await signInAs(page, RILEY);
  await expect(title(page, "Dashboard")).toBeVisible();
  const badge = page.getByRole("button", { name: `Account and settings for ${RILEY.name}` });
  await badge.click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(signInHeading(page)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test.describe("a token the API refuses", () => {
  test.use({ expectedConsoleErrors: [/status of 401/] });

  test("brings back the sign-in screen at the same address, and returns there after signing in", async ({
    page,
  }) => {
    await page.goto("/");
    await signInAs(page, RILEY);
    await expect(title(page, "Dashboard")).toBeVisible();

    await page.route("**/api/organizations", (route) =>
      route.fulfill({ status: 401, contentType: "application/json", body: '{"detail":"Sign in to continue"}' }),
    );
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: /Organizations/ }).click();

    await expect(signInHeading(page)).toBeVisible();
    await expect(page).toHaveURL(/\/organizations$/);

    await page.unroute("**/api/organizations");
    await signInAs(page, RILEY);
    await expect(title(page, "Organizations")).toBeVisible();
  });
});
