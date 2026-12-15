// Signing in with Supabase Auth (Concern 17). The browser holds only the publishable key, which
// it gets from GET /api/config with the Supabase URL, so one build works anywhere. In test mode
// that URL is the backend's own stand-in (U12).
import { createClient } from "@supabase/supabase-js";

export interface AuthSession {
  access_token: string;
}

export interface AuthFailure {
  status?: number;
  code?: string;
}

/** The part of supabase-js's `auth` that Accountable uses. */
export interface AuthClient {
  getSession(): Promise<{ data: { session: AuthSession | null } }>;
  signInWithPassword(credentials: {
    email: string;
    password: string;
  }): Promise<{ data: { session: AuthSession | null }; error: AuthFailure | null }>;
  signOut(options?: { scope?: "global" | "local" | "others" }): Promise<unknown>;
  onAuthStateChange(callback: (event: string, session: AuthSession | null) => void): {
    data: { subscription: { unsubscribe(): void } };
  };
}

export type MakeAuthClient = (url: string, publishableKey: string) => AuthClient;

interface AuthConfig {
  supabase_url: string;
  supabase_publishable_key: string;
}

export const WRONG_CREDENTIALS = "That email and password don't match.";
export const CANT_REACH = "Can't reach the sign-in service. Check your connection and try again.";

export class SignInError extends Error {}

const makeSupabaseAuth: MakeAuthClient = (url, publishableKey) =>
  createClient(url, publishableKey, {
    // Keeps the session across reloads and renews the token before it runs out (U3).
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  }).auth as unknown as AuthClient;

let makeClient: MakeAuthClient = makeSupabaseAuth;
let started: Promise<AuthClient> | null = null;
const refusedHandlers = new Set<() => void>();

/** Use another client factory, such as the tests' stand-in. Forgets any client made. */
export function setAuthClientFactory(factory: MakeAuthClient): void {
  makeClient = factory;
  started = null;
}

async function loadConfig(): Promise<AuthConfig> {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error(`GET /api/config answered ${response.status}`);
  return (await response.json()) as AuthConfig;
}

/** The test stand-in's URL is a path; supabase-js needs a whole address. */
export function absoluteUrl(url: string): string {
  return new URL(url, window.location.origin).toString().replace(/\/$/, "");
}

/** The auth client, made once from /api/config. A failed start is tried again next time. */
export function startAuth(): Promise<AuthClient> {
  started ??= loadConfig().then(
    (config) => makeClient(absoluteUrl(config.supabase_url), config.supabase_publishable_key),
    (error: unknown) => {
      started = null;
      throw error;
    },
  );
  return started;
}

/** The access token to send to the API, or null when no one is signed in. */
export async function currentAccessToken(): Promise<string | null> {
  if (!started) return null;
  try {
    const { data } = await (await started).getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

function isWrongCredentials(error: AuthFailure): boolean {
  return error.code === "invalid_credentials" || error.status === 400;
}

/** Signs in, or throws a SignInError with one of U2's two messages. */
export async function signIn(email: string, password: string): Promise<void> {
  let result: Awaited<ReturnType<AuthClient["signInWithPassword"]>>;
  try {
    result = await (await startAuth()).signInWithPassword({ email, password });
  } catch {
    throw new SignInError(CANT_REACH);
  }
  if (result.error) {
    throw new SignInError(isWrongCredentials(result.error) ? WRONG_CREDENTIALS : CANT_REACH);
  }
}

/** Ends the session (U4). `local` forgets it in this browser only, for a refused token. */
export async function signOut(scope: "global" | "local" = "global"): Promise<void> {
  if (!started) return;
  const auth = await started;
  try {
    await auth.signOut({ scope });
  } catch {
    // Supabase couldn't be told; the session still ends here.
    await auth.signOut({ scope: "local" });
  }
}

/** Called when the API refuses the token (U3). Returns a function that stops listening. */
export function onRefused(handler: () => void): () => void {
  refusedHandlers.add(handler);
  return () => {
    refusedHandlers.delete(handler);
  };
}

export function reportRefused(): void {
  refusedHandlers.forEach((handler) => handler());
}
