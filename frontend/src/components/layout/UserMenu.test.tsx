import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "../../lib/AuthProvider";
import { forgetUnsavedChoice } from "../../lib/theme";
import { installFakeAuth } from "../../test/fakeAuth";
import { fakeDeviceScheme } from "../../test/fakeDevice";
import { GETS, ME } from "../../test/fixtures";
import { fakeApi, renderWithApp } from "../../test/render";
import { UserMenu } from "./UserMenu";

beforeEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
  forgetUnsavedChoice();
});
afterEach(() => vi.restoreAllMocks());

function Status() {
  return <p>Status: {useAuth().status}</p>;
}

function setup(me = ME) {
  const auth = installFakeAuth();
  fakeApi({ ...GETS, "/me": me });
  renderWithApp(
    <AuthProvider>
      <UserMenu />
      <Status />
    </AuthProvider>,
  );
  return { user: userEvent.setup(), auth };
}

const badge = () => screen.findByRole("button", { name: "Account and settings for Riley Tester" });
const menu = () => screen.getByRole("menu");
const choice = (name: string) => screen.getByRole("menuitemradio", { name });

test("the badge shows the initials and opens the menu with name and email (U9)", async () => {
  const { user } = setup();

  expect(await badge()).toHaveTextContent("RT");
  await user.click(await badge());

  expect(within(menu()).getByText("Riley Tester")).toBeInTheDocument();
  expect(within(menu()).getByText("riley@test.local")).toBeInTheDocument();
});

test("someone with no name shows their email once", async () => {
  const { user } = setup({ ...ME, name: "nameless@test.local", email: "nameless@test.local" });

  await user.click(
    await screen.findByRole("button", { name: "Account and settings for nameless@test.local" }),
  );

  expect(within(menu()).getAllByText("nameless@test.local")).toHaveLength(1);
});

test("the three theme choices are listed with the current one checked (U9, G11)", async () => {
  localStorage.setItem("accountable-theme", "dark");
  const { user } = setup();
  await user.click(await badge());

  expect(within(menu()).getByRole("group", { name: "Theme" })).toBeInTheDocument();
  expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual([
    "Light",
    "Dark",
    "System",
  ]);
  expect(choice("Dark")).toHaveAttribute("aria-checked", "true");
  expect(choice("Light")).toHaveAttribute("aria-checked", "false");
});

test("a click on a choice applies it and keeps the menu open", async () => {
  const { user } = setup();
  await user.click(await badge());

  await user.click(choice("Dark"));

  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("accountable-theme")).toBe("dark");
  expect(choice("Dark")).toHaveAttribute("aria-checked", "true");
});

test("the keyboard opens the menu and picks System (U9)", async () => {
  fakeDeviceScheme("dark");
  const { user } = setup();
  (await badge()).focus();

  await user.keyboard("{Enter}");
  await waitFor(() => expect(menu()).toBeInTheDocument());
  expect(choice("Light")).toHaveFocus();
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(choice("System")).toHaveFocus();
  await user.keyboard("{Enter}");

  expect(choice("System")).toHaveAttribute("aria-checked", "true");
  expect(localStorage.getItem("accountable-theme")).toBe("system");
  expect(document.documentElement.dataset.theme).toBe("dark");
});

test("Sign out signs out and closes the menu (U4)", async () => {
  const { user, auth } = setup();
  await user.click(await badge());

  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

  expect(await screen.findByText("Status: signedOut")).toBeInTheDocument();
  expect(auth.signOutScopes).toEqual(["global"]);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("nothing shows until the person is known", () => {
  installFakeAuth();
  fakeApi({ ...GETS, "/me": ME });
  renderWithApp(
    <AuthProvider>
      <UserMenu />
    </AuthProvider>,
  );

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
