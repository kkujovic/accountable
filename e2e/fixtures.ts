import { test as base, expect } from "@playwright/test";

// Every e2e test starts from the sample data and fails on any console error (G9).
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page, request }, use) => {
      const reset = await request.post("http://127.0.0.1:8100/api/test/reset");
      if (reset.status() !== 404) expect(reset.ok()).toBeTruthy();
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(err.message));
      await use(errors);
      expect(errors, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
