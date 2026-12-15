import { act, renderHook } from "@testing-library/react";
import { fakeDeviceScheme } from "../test/fakeDevice";
import {
  currentChoice,
  currentTheme,
  forgetUnsavedChoice,
  setThemeChoice,
  useTheme,
  useThemeChoice,
} from "./theme";

const stored = () => localStorage.getItem("accountable-theme");
const onPage = () => document.documentElement.dataset.theme;

beforeEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
  forgetUnsavedChoice();
});
afterEach(() => vi.restoreAllMocks());

test("Light is the choice and the mode when nothing is set", () => {
  fakeDeviceScheme("dark");

  expect(currentChoice()).toBe("light");
  expect(currentTheme()).toBe("light");
});

test.each([
  ["dark", "dark"],
  ["light", "light"],
] as const)("choosing %s saves it and shows %s", (choice, mode) => {
  setThemeChoice(choice);

  expect(stored()).toBe(choice);
  expect(onPage()).toBe(mode);
  expect(currentChoice()).toBe(choice);
});

test("a stored dark from before this change is still Dark", () => {
  localStorage.setItem("accountable-theme", "dark");

  expect(currentChoice()).toBe("dark");
});

test("an unknown stored value counts as Light", () => {
  localStorage.setItem("accountable-theme", "sepia");

  expect(currentChoice()).toBe("light");
});

test.each(["light", "dark"] as const)("System shows the device's mode, here %s", (device) => {
  fakeDeviceScheme(device);

  setThemeChoice("system");

  expect(stored()).toBe("system");
  expect(onPage()).toBe(device);
});

test("System follows the device when it changes, without a reload", () => {
  const device = fakeDeviceScheme("light");
  const { result } = renderHook(() => ({ mode: useTheme(), choice: useThemeChoice() }));

  act(() => setThemeChoice("system"));
  expect(result.current).toEqual({ mode: "light", choice: "system" });

  act(() => device.set("dark"));
  expect(result.current).toEqual({ mode: "dark", choice: "system" });
  expect(onPage()).toBe("dark");

  act(() => device.set("light"));
  expect(result.current.mode).toBe("light");
});

test("Light and Dark ignore the device", () => {
  const device = fakeDeviceScheme("light");
  const { result } = renderHook(() => useTheme());

  act(() => setThemeChoice("light"));
  act(() => device.set("dark"));

  expect(result.current).toBe("light");
  expect(onPage()).toBe("light");
});

test("nothing listens to the device once nothing reads the mode", () => {
  const device = fakeDeviceScheme();
  const { unmount } = renderHook(() => useTheme());
  expect(device.listening()).toBe(1);

  unmount();

  expect(device.listening()).toBe(0);
});

test("the choice still works for the visit when storage can't be used", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  const { result } = renderHook(() => ({ mode: useTheme(), choice: useThemeChoice() }));

  act(() => setThemeChoice("dark"));

  expect(result.current).toEqual({ mode: "dark", choice: "dark" });
  expect(onPage()).toBe("dark");
});

test("storage that can't even be read counts as Light", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });

  expect(currentChoice()).toBe("light");
});
