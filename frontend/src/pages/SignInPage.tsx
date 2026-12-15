// The sign-in screen (U2): email and password, no sign-up and no password reset.
import { useState, type FormEvent } from "react";
import { Wordmark } from "../components/layout/Sidebar";
import { Button } from "../components/ui/Button";
import { Field, TextInput } from "../components/ui/Field";
import { SignInError } from "../lib/auth";
import { useAuth } from "../lib/AuthProvider";

export function SignInPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setIsBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (reason) {
      setError(reason instanceof SignInError ? reason.message : "Something went wrong.");
      setPassword("");
      setIsBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-page px-6 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 text-center">
          <div className="inline-flex">
            <Wordmark />
          </div>
          <p className="font-serif text-[17px] text-ink-muted italic">Sales, kept in order</p>
        </div>
        <section className="rounded-[18px] bg-panel px-8 py-8 shadow-card">
          <h1 className="mb-6 text-[24px] font-semibold">Sign in</h1>
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <Field label="Email" htmlFor="sign-in-email">
              <TextInput
                id="sign-in-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field label="Password" htmlFor="sign-in-password">
              <TextInput
                id="sign-in-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            {error && (
              <p role="alert" className="text-[13px] font-medium text-raspberry-ink">
                {error}
              </p>
            )}
            <Button type="submit" className="mt-2 w-full" disabled={isBusy} aria-busy={isBusy}>
              {isBusy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </section>
        <p className="mt-5 text-center text-[13px] text-ink-muted">
          To get an account, ask whoever runs Accountable for your team.
        </p>
      </div>
    </main>
  );
}
