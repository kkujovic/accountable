// Signs in as Riley Tester through the sign-in screen once, and saves the session for the
// signed-in tests (U12). The stand-in in the backend answers, never Supabase.
import { test as setup, expect } from "@playwright/test";
import { SIGNED_IN_STATE } from "../playwright.config";
import { RILEY } from "./fixtures";
import { signInAs } from "./helpers";

setup("sign in as Riley Tester", async ({ page }) => {
  await page.goto("/");
  await signInAs(page, RILEY);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: SIGNED_IN_STATE });
});
