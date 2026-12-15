// Splits a name into the part that matches the search and the parts around it (F4).

export interface Part {
  text: string;
  match: boolean;
}

/**
 * The name in parts, the first place the search appears marked as the match, ignoring case.
 * A name that changes length when lowercased (a rare letter such as İ) is left whole, since
 * its positions can't be mapped back.
 */
export function highlight(name: string, search: string): Part[] {
  const query = search.trim().toLowerCase();
  const lowered = name.toLowerCase();
  const at = query && lowered.length === name.length ? lowered.indexOf(query) : -1;
  if (at < 0) return [{ text: name, match: false }];
  const end = at + query.length;
  return [
    { text: name.slice(0, at), match: false },
    { text: name.slice(at, end), match: true },
    { text: name.slice(end), match: false },
  ].filter((part) => part.text !== "");
}
