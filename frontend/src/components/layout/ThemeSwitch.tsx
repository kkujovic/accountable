import { setTheme, useTheme } from "../../lib/theme";

/** The "Dark mode" switch at the bottom of the sidebar (G11). */
export function ThemeSwitch() {
  const isDark = useTheme() === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="mt-2 flex shrink-0 items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:text-ink"
    >
      Dark mode
      <span
        aria-hidden="true"
        className={`flex h-5 w-9 rounded-full p-0.5 transition-colors ${isDark ? "bg-sea" : "bg-slate"}`}
      >
        <span
          className={`h-4 w-4 rounded-full transition-transform ${isDark ? "translate-x-4 bg-midnight" : "bg-on-fill"}`}
        />
      </span>
    </button>
  );
}
