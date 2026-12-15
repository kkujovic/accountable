// Whether someone is signed in, for the whole app (U1, U3, U4).
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as auth from "./auth";

export type AuthStatus = "starting" | "signedOut" | "signedIn";

interface AuthState {
  status: AuthStatus;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>("starting");

  useEffect(() => {
    let isCurrent = true;
    let unsubscribe = () => {};
    const checkSession = () =>
      auth.startAuth().then(
        async (client) => {
          const { data } = await client.getSession();
          if (isCurrent) setStatus(data.session ? "signedIn" : "signedOut");
          return client;
        },
        () => {
          if (isCurrent) setStatus("signedOut");
          return null;
        },
      );
    void checkSession().then((client) => {
      if (!client || !isCurrent) return;
      // Also catches a session that ends by itself, such as a renewal Supabase refused.
      const listener = client.onAuthStateChange((_event, session) => {
        if (isCurrent) setStatus(session ? "signedIn" : "signedOut");
      });
      unsubscribe = () => listener.data.subscription.unsubscribe();
    });
    // Back after signing out can bring a page back from the browser's cache, showing what it
    // showed before. Hide it at once and ask again whether anyone is signed in (U4).
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setStatus("starting");
      void checkSession();
    }
    window.addEventListener("pageshow", onPageShow);
    // A token the API refuses shows the sign-in screen at the same address (U3).
    const stopListening = auth.onRefused(() => {
      setStatus("signedOut");
      void auth.signOut("local");
    });
    return () => {
      isCurrent = false;
      unsubscribe();
      stopListening();
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  // Once the app has gone from the screen, forget every record it held (U4).
  useEffect(() => {
    if (status === "signedOut") queryClient.clear();
  }, [status, queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      status,
      async signIn(email, password) {
        await auth.signIn(email, password);
        setStatus("signedIn");
      },
      async signOut() {
        // The session leaves storage before the sign-in screen shows, so leaving the page
        // straight after can't cancel the sign-out and keep the session (U4).
        await auth.signOut();
        setStatus("signedOut");
      },
    }),
    [status],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth needs an AuthProvider");
  return state;
}
