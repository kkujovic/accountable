import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CANT_REACH, WRONG_CREDENTIALS } from "../lib/auth";
import { AuthProvider } from "../lib/AuthProvider";
import { installFakeAuth, TEST_PASSWORD } from "../test/fakeAuth";
import { fakeApi } from "../test/render";
import { SignInPage } from "./SignInPage";

function showSignIn() {
  const fake = installFakeAuth({ signedIn: false });
  fakeApi({});
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <SignInPage />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { fake, user: userEvent.setup() };
}

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const button = () => screen.getByRole("button", { name: /Sign/ });

async function fillIn(user: ReturnType<typeof userEvent.setup>, secret: string) {
  await user.type(email(), "riley@test.local");
  await user.type(password(), secret);
  await user.click(button());
}

test("labeled email and password fields, the title and the account line (U2)", () => {
  showSignIn();

  expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
  expect(email()).toHaveAttribute("type", "email");
  expect(password()).toHaveAttribute("type", "password");
  expect(screen.getByText("Sales, kept in order")).toBeInTheDocument();
  expect(
    screen.getByText("To get an account, ask whoever runs Accountable for your team."),
  ).toBeInTheDocument();
});

test("there is no sign-up or password reset link (U2)", () => {
  showSignIn();

  expect(screen.queryAllByRole("link")).toHaveLength(0);
  expect(screen.queryByText(/sign up|forgot|reset/i)).not.toBeInTheDocument();
});

test("the button is busy while the request is out", async () => {
  const { fake, user } = showSignIn();
  const release = fake.holdSignIns();

  await fillIn(user, TEST_PASSWORD);

  expect(button()).toBeDisabled();
  expect(button()).toHaveAttribute("aria-busy", "true");
  expect(button()).toHaveTextContent("Signing in…");
  release();
  await vi.waitFor(async () =>
    expect((await fake.client.getSession()).data.session).not.toBeNull(),
  );
});

test("a wrong password says so and keeps the email", async () => {
  const { user } = showSignIn();

  await fillIn(user, "wrong");

  expect(await screen.findByRole("alert")).toHaveTextContent(WRONG_CREDENTIALS);
  expect(email()).toHaveValue("riley@test.local");
  expect(password()).toHaveValue("");
  expect(button()).toBeEnabled();
});

test("an unreachable sign-in service gives the connection message", async () => {
  const { fake, user } = showSignIn();
  fake.failNextSignIn("throw");

  await fillIn(user, TEST_PASSWORD);

  expect(await screen.findByRole("alert")).toHaveTextContent(CANT_REACH);
});
