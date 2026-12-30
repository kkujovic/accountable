/** The order every table sorts its values in: numbers by size, and text as English reads it, ignoring case. */
export function compare(a: string | number, b: string | number) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}
