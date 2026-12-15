// A stand-in for supabase-js's auth in unit tests. It keeps its session in memory and tells
// listeners about sign-in and sign-out, as Supabase does.
import {
  setAuthClientFactory,
  type AuthClient,
  type AuthFailure,
  type AuthSession,
} from "../lib/auth";

export const TEST_CONFIG = {
  supabase_url: "/api/test/auth",
  supabase_publishable_key: "stand-in-publishable-key",
};
export const TEST_PASSWORD = "test-password";
export const TEST_TOKEN = "test-access-token";

const SESSION: AuthSession = { access_token: TEST_TOKEN };

type Listener = (event: string, session: AuthSession | null) => void;

export interface FakeAuth {
  client: AuthClient;
  /** The URL and key the app made the client with. */
  madeWith: { url: string; key: string } | null;
  signOutScopes: string[];
  /** What the next sign-in gets instead of checking the password. */
  failNextSignIn(failure: AuthFailure | "throw"): void;
  /** The session is gone from storage, as when another page signed out, with no event here. */
  forgetSessionQuietly(): void;
  /** Holds sign-outs until the returned function is called. */
  holdSignOuts(): () => void;
  /** Holds sign-ins until the returned function is called. */
  holdSignIns(): () => void;
  /** Ends the session as Supabase does when a renewal is refused. */
  endSession(): void;
}

export function fakeAuth({ signedIn = true } = {}): FakeAuth {
  let session: AuthSession | null = signedIn ? SESSION : null;
  let nextFailure: AuthFailure | "throw" | null = null;
  let held: Promise<void> | null = null;
  let heldSignOut: Promise<void> | null = null;
  const listeners = new Set<Listener>();
  const tell = (event: string) => listeners.forEach((listener) => listener(event, session));

  const fake: FakeAuth = {
    madeWith: null,
    signOutScopes: [],
    failNextSignIn(failure) {
      nextFailure = failure;
    },
    holdSignIns() {
      let release = () => {};
      held = new Promise((resolve) => {
        release = resolve;
      });
      return release;
    },
    holdSignOuts() {
      let release = () => {};
      heldSignOut = new Promise((resolve) => {
        release = resolve;
      });
      return release;
    },
    endSession() {
      session = null;
      tell("SIGNED_OUT");
    },
    forgetSessionQuietly() {
      session = null;
    },
    client: {
      async getSession() {
        return { data: { session } };
      },
      async signInWithPassword({ password }) {
        if (held) await held;
        const failure = nextFailure;
        nextFailure = null;
        if (failure === "throw") throw new TypeError("Failed to fetch");
        if (failure) return { data: { session: null }, error: failure };
        if (password !== TEST_PASSWORD) {
          return { data: { session: null }, error: { status: 400, code: "invalid_credentials" } };
        }
        session = SESSION;
        tell("SIGNED_IN");
        return { data: { session }, error: null };
      },
      async signOut(options) {
        fake.signOutScopes.push(options?.scope ?? "global");
        if (heldSignOut) await heldSignOut;
        session = null;
        tell("SIGNED_OUT");
        return { error: null };
      },
      onAuthStateChange(callback) {
        listeners.add(callback);
        return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
      },
    },
  };
  return fake;
}

/** Makes the app use a new stand-in, and returns it. */
export function installFakeAuth(options: { signedIn?: boolean } = {}): FakeAuth {
  const fake = fakeAuth(options);
  setAuthClientFactory((url, key) => {
    fake.madeWith = { url, key };
    return fake.client;
  });
  return fake;
}
