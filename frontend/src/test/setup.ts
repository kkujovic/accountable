import "@testing-library/jest-dom/vitest";
import { installFakeAuth } from "./fakeAuth";

// Every test starts signed in, with Supabase replaced by a stand-in. A test that needs to
// start signed out, or to watch the stand-in, calls installFakeAuth() itself.
beforeEach(() => {
  installFakeAuth();
});

// Browser APIs jsdom lacks, used by Radix (popover, dialog) and cmdk.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};

// jsdom has no media queries; every query answers "no".
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
