// A device whose light or dark setting a test can change, through matchMedia.

export function fakeDeviceScheme(initial: "light" | "dark" = "light") {
  let dark = initial === "dark";
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        get matches() {
          return query === "(prefers-color-scheme: dark)" && dark;
        },
        media: query,
        addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
          listeners.add(listener),
        removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
          listeners.delete(listener),
      }) as unknown as MediaQueryList,
  );
  return {
    set(scheme: "light" | "dark") {
      dark = scheme === "dark";
      listeners.forEach((listener) => listener({ matches: dark } as MediaQueryListEvent));
    },
    listening: () => listeners.size,
  };
}
