import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App, makeQueryClient } from "../../App";
import { AuthProvider, useAuth } from "../../lib/AuthProvider";
import { makeDashboard, makePipeline, SUMMARY } from "../../test/dashboardData";
import { installFakeAuth, TEST_PASSWORD } from "../../test/fakeAuth";
import { CONTACTS, COUNTS, GETS } from "../../test/fixtures";
import { fakeApi } from "../../test/render";

const ANSWERS = {
  ...GETS,
  "/contacts": CONTACTS,
  "/contacts/status-counts": COUNTS,
  "/summary": SUMMARY,
  "/dashboard": makeDashboard(),
  "/pipeline": makePipeline([]),
};

function openAt(path: string, { signedIn = true, client = makeQueryClient() } = {}) {
  window.history.pushState({}, "", path);
  const fake = installFakeAuth({ signedIn });
  const api = fakeApi(ANSWERS);
  render(<App client={client} />);
  return { api, fake, client, user: userEvent.setup() };
}

const signInScreen = () => screen.findByRole("heading", { level: 1, name: "Sign in" });
const title = (name: string) => screen.findByRole("heading", { level: 1, name });

async function signInAsRiley(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email"), "riley@test.local");
  await user.type(screen.getByLabelText("Password"), TEST_PASSWORD);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

test.each(["/", "/deals/3", "/organizations", "/nowhere"])(
  "signed out, %s shows the sign-in screen and fetches nothing but /config (U1)",
  async (path) => {
    const { api } = openAt(path, { signedIn: false });

    expect(await signInScreen()).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).not.toBeInTheDocument();
    expect(api.calls.map((call) => call.path)).toEqual(["/config"]);
    expect(window.location.pathname).toBe(path);
  },
);

test.each([
  ["/", "Dashboard"],
  ["/deals", "Deals"],
])("after signing in at %s, that page opens (U1)", async (path, name) => {
  const { user } = openAt(path, { signedIn: false });
  await signInScreen();

  await signInAsRiley(user);

  expect(await title(name)).toBeInTheDocument();
  expect(window.location.pathname).toBe(path);
});

test("a token the API refuses shows the sign-in screen at the same address (U3)", async () => {
  window.history.pushState({}, "", "/organizations");
  const fake = installFakeAuth();
  fakeApi(ANSWERS);
  const refusing = globalThis.fetch;
  let isRefusing = true;
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
    isRefusing && path === "/api/organizations"
      ? Promise.resolve(new Response('{"detail":"Sign in to continue"}', { status: 401 }))
      : refusing(path, init),
  );
  render(<App />);
  const user = userEvent.setup();

  expect(await signInScreen()).toBeInTheDocument();
  expect(window.location.pathname).toBe("/organizations");
  expect(fake.signOutScopes).toEqual(["local"]);

  isRefusing = false;
  await signInAsRiley(user);
  expect(await title("Organizations")).toBeInTheDocument();
});

test("a session that ends by itself shows the sign-in screen and drops the records", async () => {
  const client = new QueryClient();
  const { fake } = openAt("/", { client });
  await title("Dashboard");
  expect(client.getQueryCache().getAll().length).toBeGreaterThan(0);

  act(() => fake.endSession());

  expect(await signInScreen()).toBeInTheDocument();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});

/** The browser brings the page back from its back/forward cache. */
function restoreFromCache(persisted = true) {
  const event = new Event("pageshow") as PageTransitionEvent;
  Object.defineProperty(event, "persisted", { value: persisted });
  window.dispatchEvent(event);
}

test("a page brought back by Back after signing out elsewhere shows no records (U4)", async () => {
  const client = new QueryClient();
  const { fake } = openAt("/", { client });
  await title("Dashboard");
  fake.forgetSessionQuietly();

  act(() => restoreFromCache());

  expect(screen.queryByRole("heading", { level: 1, name: "Dashboard" })).not.toBeInTheDocument();
  expect(await signInScreen()).toBeInTheDocument();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});

test("a page brought back while still signed in shows the app again", async () => {
  openAt("/");
  await title("Dashboard");

  act(() => restoreFromCache());

  expect(await title("Dashboard")).toBeInTheDocument();
});

test("an ordinary page load is not a restore", async () => {
  const { fake } = openAt("/");
  await title("Dashboard");
  fake.forgetSessionQuietly();

  act(() => restoreFromCache(false));

  expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
});

function SignOutButton() {
  const { signOut } = useAuth();
  return (
    <button type="button" onClick={() => void signOut()}>
      Leave
    </button>
  );
}

test("signing out clears every cached record (U4)", async () => {
  const fake = installFakeAuth();
  fakeApi(ANSWERS);
  const client = new QueryClient();
  client.setQueryData(["organizations"], [{ id: 1, name: "Secret Co" }]);
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <SignOutButton />
      </AuthProvider>
    </QueryClientProvider>,
  );

  await userEvent.setup().click(screen.getByRole("button", { name: "Leave" }));

  await vi.waitFor(() => expect(client.getQueryData(["organizations"])).toBeUndefined());
  expect(fake.signOutScopes).toEqual(["global"]);
});

test("the sign-in screen waits until the session has ended (U4)", async () => {
  const { fake, user } = openAt("/");
  await title("Dashboard");
  const release = fake.holdSignOuts();

  await user.click(await screen.findByRole("button", { name: /^Account and settings for / }));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

  expect(screen.queryByRole("heading", { level: 1, name: "Sign in" })).not.toBeInTheDocument();
  await act(async () => release());
  expect(await signInScreen()).toBeInTheDocument();
});

test("useAuth outside the provider is a mistake", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<SignOutButton />)).toThrow(/AuthProvider/);
});
