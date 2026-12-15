// Colors are tokens in index.css, and nowhere else (Concern 16), and text is readable in both
// modes (spec, Colors).
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Read from disk: Vitest empties imported CSS.
const stylesheet = readFileSync(resolve(import.meta.dirname, "index.css"), "utf8");
const SOURCES = import.meta.glob<string>(
  ["../**/*.{ts,tsx}", "!../**/*.test.{ts,tsx}", "!../test/**"],
  { query: "?raw", import: "default", eager: true },
);

const WRITTEN_COLOR =
  /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|rgba?\(|\b(?:bg|text|fill|stroke|border|ring|shadow|outline|accent)-(?:white|black)\b/gi;

test("no component or library file writes a color of its own", () => {
  const found = Object.entries(SOURCES).flatMap(([file, source]) =>
    (source.match(WRITTEN_COLOR) ?? []).map((color) => `${file}: ${color}`),
  );

  expect(Object.keys(SOURCES)).toContain("../lib/stages.ts");
  expect(found).toEqual([]);
});

type Mode = "light" | "dark";

/** A token's six-digit hex value in one mode. */
function colorOf(token: string, mode: Mode): string {
  const value = new RegExp(`--color-${token}:\\s*([^;]+);`).exec(stylesheet)?.[1] ?? "";
  const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(value);
  const hex = pair ? pair[mode === "light" ? 1 : 2] : value;
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`--color-${token} isn't a color: "${value}"`);
  return hex;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string): number {
  const [darker, lighter] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

const HUES = ["sea", "marigold", "coral", "cerulean", "raspberry", "negotiation"];
const INKS = ["ink", "ink-muted", ...HUES.map((hue) => `${hue}-ink`)];
const GROUNDS = ["page", "panel", "soft", "slate-tint", ...HUES.map((hue) => `${hue}-tint`)];

const TEXT_PAIRS: [string, string][] = [
  ...INKS.flatMap((ink) => GROUNDS.map((ground): [string, string] => [ink, ground])),
  ["ink", "menu"],
  ["ink-muted", "menu"],
  ["ink", "menu-hover"],
  ["ink-muted", "menu-hover"],
  ["on-inverse", "inverse"],
  ["on-inverse-muted", "inverse"],
  ["on-fill", "danger"],
  ["on-negotiation", "negotiation"],
  ["on-team", "team"],
];

// Light mode's colors are older than this test and stay as they were. These pairs are under
// 4.5:1 there. Only the first is on screen: the Negotiation column's "expected" line.
const UNDER_IN_LIGHT = [
  "ink-muted on negotiation-tint",
  "ink-muted on raspberry-tint",
  "sea-ink on negotiation-tint",
  "coral-ink on cerulean-tint",
  "coral-ink on raspberry-tint",
  "coral-ink on negotiation-tint",
  "coral-ink on slate-tint",
  "cerulean-ink on raspberry-tint",
  "cerulean-ink on negotiation-tint",
  "raspberry-ink on negotiation-tint",
];

function pairsUnder(minimum: number, mode: Mode): string[] {
  return TEXT_PAIRS.filter(
    ([text, ground]) => contrast(colorOf(text, mode), colorOf(ground, mode)) < minimum,
  ).map(([text, ground]) => `${text} on ${ground}`);
}

test("in dark mode every text color is at least 4.5:1 on every background", () => {
  expect(pairsUnder(4.5, "dark")).toEqual([]);
});

test("in light mode only the pairs known to be faint are under 4.5:1", () => {
  expect(pairsUnder(4.5, "light").sort()).toEqual([...UNDER_IN_LIGHT].sort());
});
