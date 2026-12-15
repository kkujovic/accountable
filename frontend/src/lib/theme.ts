// Light, Dark or System (Concern 16, G11, G12). The choice is kept in local storage; the page's
// data-theme attribute is the mode on screen. The script in index.html sets it from storage
// before the first paint, resolving System from the device.
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

const STORAGE_KEY = "accountable-theme";
const DEVICE_DARK = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();
/** The choice when storage is blocked, so it still lasts for the visit. */
let unsaved: ThemeChoice | null = null;

function isChoice(value: unknown): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

function storedChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isChoice(value) ? value : "light";
  } catch {
    return "light";
  }
}

export function currentChoice(): ThemeChoice {
  return unsaved ?? storedChoice();
}

function deviceTheme(): Theme {
  return window.matchMedia(DEVICE_DARK).matches ? "dark" : "light";
}

/** The mode on screen. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function apply(): void {
  const choice = currentChoice();
  document.documentElement.dataset.theme = choice === "system" ? deviceTheme() : choice;
  listeners.forEach((listener) => listener());
}

export function setThemeChoice(choice: ThemeChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
    unsaved = null;
  } catch {
    // Storage is blocked or full: the choice lasts until the page is reloaded.
    unsaved = choice;
  }
  apply();
}

function followDevice(): void {
  if (currentChoice() === "system") apply();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.matchMedia(DEVICE_DARK).addEventListener("change", followDevice);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0)
      window.matchMedia(DEVICE_DARK).removeEventListener("change", followDevice);
  };
}

/** The mode on screen, `"light"` or `"dark"`, System resolved. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}

/** The choice in the user menu: `"light"`, `"dark"` or `"system"`. */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, currentChoice);
}

/** Forget a choice held only in memory (tests). */
export function forgetUnsavedChoice(): void {
  unsaved = null;
}
