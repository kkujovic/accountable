// Stand-ins for the layout jsdom lacks, and ways to move cards, for board tests.
import { act, fireEvent, screen, within } from "@testing-library/react";

function box(x: number, y: number, width: number, height: number): DOMRect {
  return new DOMRect(x, y, width, height);
}

/** dnd-kit places the card that follows the pointer where the picked-up card was. */
function overlayBox(overlay: HTMLElement): DOMRect {
  const { left, top, width, height } = overlay.style;
  return box(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height));
}

/** Columns 200px apart and 180px wide, starting at y=100; cards 110px apart. */
function layOut(this: Element, columnHeight: number): DOMRect {
  const overlay = this.closest<HTMLElement>('[style*="position: fixed"]');
  if (overlay) return overlayBox(overlay);
  const list = this.closest("[data-stage-index]");
  if (!list) return box(0, 0, 180, 100);
  const left = Number(list.getAttribute("data-stage-index")) * 200;
  if (this === list) return box(left, 100, 180, columnHeight);
  const card = this.closest("[data-deal-id]");
  const place = card ? Array.from(list.children).indexOf(card) : 0;
  return box(left, 100 + place * 110, 180, 100);
}

export function mockBoardLayout({ columnHeight = 200 } = {}) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return layOut.call(this, columnHeight);
  });
}

/** The sensors and dnd-kit's measuring both work on later ticks. */
const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

export async function press(code: string) {
  fireEvent.keyDown(document.activeElement!, { code, key: code === "Space" ? " " : code });
  await tick();
}

export const card = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

/** Picks the card up with the keyboard, presses the arrows, and drops it. */
export async function moveByKeyboard(name: string, ...arrows: string[]) {
  card(name).focus();
  await press("Space");
  for (const arrow of arrows) await press(arrow);
  await press("Space");
}

export const cardNames = (label: string) =>
  within(screen.getByRole("list", { name: `${label} deals` }))
    .queryAllByRole("button")
    .map((b) => b.getAttribute("aria-label")!.split(",")[0]);

export async function pointerDown(name: string, x: number, y: number) {
  fireEvent.pointerDown(card(name), { clientX: x, clientY: y, button: 0, isPrimary: true });
  await tick();
}

export async function pointerMove(x: number, y: number) {
  fireEvent.pointerMove(document, { clientX: x, clientY: y, isPrimary: true });
  await tick();
}

export async function pointerUp() {
  fireEvent.pointerUp(document, { isPrimary: true });
  await tick();
}
