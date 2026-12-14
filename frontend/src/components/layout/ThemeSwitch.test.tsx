import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeSwitch } from "./ThemeSwitch";

const darkMode = () => screen.getByRole("switch", { name: "Dark mode" });

beforeEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});

test("it is a switch named Dark mode, off by default", () => {
  render(<ThemeSwitch />);

  expect(darkMode()).not.toBeChecked();
});

test.each([
  ["a click", (user: ReturnType<typeof userEvent.setup>) => user.click(darkMode())],
  ["Space", (user: ReturnType<typeof userEvent.setup>) => user.keyboard(" ")],
  ["Enter", (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Enter}")],
])("%s turns dark mode on and off again", async (_, toggle) => {
  const user = userEvent.setup();
  render(<ThemeSwitch />);
  darkMode().focus();

  await toggle(user);

  expect(darkMode()).toBeChecked();
  expect(document.documentElement.dataset.theme).toBe("dark");

  await toggle(user);

  expect(darkMode()).not.toBeChecked();
  expect(document.documentElement.dataset.theme).toBe("light");
});

test("it shows on when the page is already dark", () => {
  document.documentElement.dataset.theme = "dark";

  render(<ThemeSwitch />);

  expect(darkMode()).toBeChecked();
});
