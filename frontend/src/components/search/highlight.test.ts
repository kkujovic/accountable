import { highlight } from "./highlight";

test.each([
  [
    "Tidewater Ports",
    "tide",
    [
      ["Tide", true],
      ["water Ports", false],
    ],
  ],
  [
    "Tidewater Ports",
    "WATER",
    [
      ["Tide", false],
      ["water", true],
      [" Ports", false],
    ],
  ],
  [
    "Tidewater Ports",
    "Ports",
    [
      ["Tidewater ", false],
      ["Ports", true],
    ],
  ],
  [
    "Ines Duarte",
    "s du",
    [
      ["Ine", false],
      ["s Du", true],
      ["arte", false],
    ],
  ],
  [
    "Émile Zola",
    "émile",
    [
      ["Émile", true],
      [" Zola", false],
    ],
  ],
  [
    "émile zola",
    "ÉMILE",
    [
      ["émile", true],
      [" zola", false],
    ],
  ],
  [
    "Harbor Analytics",
    "  harbor ",
    [
      ["Harbor", true],
      [" Analytics", false],
    ],
  ],
])("%s with %s", (name, search, parts) => {
  expect(highlight(name, search)).toEqual(parts.map(([text, match]) => ({ text, match })));
});

test("only the first place the search appears is marked", () => {
  expect(highlight("Bank of Banks", "bank")).toEqual([
    { text: "Bank", match: true },
    { text: " of Banks", match: false },
  ]);
});

test.each([
  ["Acme", "zeta"],
  ["Acme", ""],
  ["İstanbul Trade", "trade"],
])("%s with %s has no match marked", (name, search) => {
  expect(highlight(name, search)).toEqual([{ text: name, match: false }]);
});
