import { installFakeAuth, TEST_CONFIG, TEST_PASSWORD } from "../test/fakeAuth";
import {
  absoluteUrl,
  CANT_REACH,
  currentAccessToken,
  signIn,
  signOut,
  startAuth,
  WRONG_CREDENTIALS,
} from "./auth";

function answerConfig(config: unknown = TEST_CONFIG, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(config), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function signInMessage(password: string): Promise<string> {
  return signIn("riley@test.local", password).then(
    () => "signed in",
    (error: Error) => error.message,
  );
}

test("the client is made from /api/config, with a relative URL made absolute", async () => {
  const fake = installFakeAuth();
  const fetchMock = answerConfig();

  await startAuth();

  expect(fetchMock).toHaveBeenCalledWith("/api/config");
  expect(fake.madeWith).toEqual({
    url: `${window.location.origin}/api/test/auth`,
    key: "stand-in-publishable-key",
  });
});

test("Supabase's own address is used as it is", () => {
  expect(absoluteUrl("https://project.supabase.co")).toBe("https://project.supabase.co");
  expect(absoluteUrl("https://project.supabase.co/")).toBe("https://project.supabase.co");
});

test("the client is made only once", async () => {
  installFakeAuth();
  const fetchMock = answerConfig();

  await Promise.all([startAuth(), startAuth()]);

  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("a wrong email or password gives U2's message", async () => {
  installFakeAuth({ signedIn: false });
  answerConfig();

  expect(await signInMessage("wrong")).toBe(WRONG_CREDENTIALS);
  expect(await currentAccessToken()).toBeNull();
});

test.each([
  ["the request fails", "throw" as const],
  ["Supabase has an error of its own", { status: 503 }],
  ["the network is down", { status: 0 }],
])("when %s, sign-in says it can't reach the service", async (_case, failure) => {
  const fake = installFakeAuth({ signedIn: false });
  answerConfig();
  fake.failNextSignIn(failure);

  expect(await signInMessage(TEST_PASSWORD)).toBe(CANT_REACH);
});

test("when the config can't be loaded, sign-in says so and tries again next time", async () => {
  installFakeAuth({ signedIn: false });
  answerConfig({}, 502);
  expect(await signInMessage(TEST_PASSWORD)).toBe(CANT_REACH);

  answerConfig();
  expect(await signInMessage(TEST_PASSWORD)).toBe("signed in");
});

test("signing in gives a token, and signing out ends the session", async () => {
  const fake = installFakeAuth({ signedIn: false });
  answerConfig();

  await signIn("riley@test.local", TEST_PASSWORD);
  expect(await currentAccessToken()).toBe("test-access-token");

  await signOut();
  expect(await currentAccessToken()).toBeNull();
  expect(fake.signOutScopes).toEqual(["global"]);
});

test("before anything has started there is no token and nothing to sign out", async () => {
  installFakeAuth();

  expect(await currentAccessToken()).toBeNull();
  await expect(signOut()).resolves.toBeUndefined();
});
