import type { ReactNode } from "react";
import { GlobalSearch } from "../search/GlobalSearch";

/** Across the top of the main area: the search on the left, the user menu on the right. */
export function TopBar({ menu }: { menu?: ReactNode }) {
  return (
    <header className="mb-6 flex h-10 items-center justify-between gap-6">
      <GlobalSearch />
      {menu}
    </header>
  );
}
