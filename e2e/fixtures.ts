import { test as base, expect, type APIRequestContext } from "@playwright/test";

export const API = "http://127.0.0.1:8100/api";
const STAND_IN_TOKEN = `${API}/test/auth/auth/v1/token?grant_type=password`;

/** The test people the backend's stand-in for Supabase Auth signs in (U12). */
export const TEST_PASSWORD = "test-password";
export const RILEY = { email: "riley@test.local", name: "Riley Tester", initials: "RT" };
export const SAM = { email: "sam@test.local", name: "Sam Second", initials: "SS" };
export type TestPerson = typeof RILEY;

/** An access token from the stand-in, for calling the API directly. */
export async function tokenFor(request: APIRequestContext, person: TestPerson): Promise<string> {
  const response = await request.post(STAND_IN_TOKEN, {
    data: { email: person.email, password: TEST_PASSWORD },
  });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).access_token as string;
}

// Every e2e test starts from the sample data and fails on any console error (G9). A test that
// provokes an error on purpose, such as a refused sign-in, lists it in `expectedConsoleErrors`.
// `request` calls the API as Riley Tester.
export const test = base.extend<{
  consoleErrors: string[];
  expectedConsoleErrors: RegExp[];
}>({
  expectedConsoleErrors: [[], { option: true }],
  request: async ({ playwright }, use) => {
    const anonymous = await playwright.request.newContext();
    const token = await tokenFor(anonymous, RILEY);
    await anonymous.dispose();
    const signedIn = await playwright.request.newContext({
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    await use(signedIn);
    await signedIn.dispose();
  },
  consoleErrors: [
    async ({ page, request, expectedConsoleErrors }, use) => {
      const reset = await request.post(`${API}/test/reset`);
      if (reset.status() !== 404) expect(reset.ok()).toBeTruthy();
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(err.message));
      await use(errors);
      const unexpected = errors.filter((text) => !expectedConsoleErrors.some((re) => re.test(text)));
      expect(unexpected, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
