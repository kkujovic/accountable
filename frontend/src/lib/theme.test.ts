import { act, renderHook } from "@testing-library/react";
import { currentTheme, setTheme, useTheme } from "./theme";

const stored = () => localStorage.getItem("accountable-theme");

beforeEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

test("the mode is light when nothing is set", () => {
  expect(currentTheme()).toBe("light");
});

test.each(["dark", "light"] as const)("setting %s marks the page and saves the choice", (theme) => {
  setTheme(theme);

  expect(document.documentElement.dataset.theme).toBe(theme);
  expect(stored()).toBe(theme);
  expect(currentTheme()).toBe(theme);
});

test("whatever reads the mode hears about a change", () => {
  const { result } = renderHook(() => useTheme());

  act(() => setTheme("dark"));

  expect(result.current).toBe("dark");
});

test("the mode still changes when storage can't be used", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  const { result } = renderHook(() => useTheme());

  act(() => setTheme("dark"));

  expect(result.current).toBe("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
});
