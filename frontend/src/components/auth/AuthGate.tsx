// Signed out, every address shows the sign-in screen and nothing is fetched. The address stays
// as it is, so signing in opens the page that was asked for (U1, U3).
import type { ReactNode } from "react";
import { useAuth } from "../../lib/AuthProvider";
import { SignInPage } from "../../pages/SignInPage";

export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status === "starting") return null;
  if (status === "signedOut") return <SignInPage />;
  return children;
}
