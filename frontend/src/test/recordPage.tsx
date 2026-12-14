// Renders a page at a route, so its URL parameters and navigation work.
import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { Route, Routes } from "react-router";
import { renderWithApp } from "./render";

export function renderPage(path: string, route: string, page: ReactNode) {
  return renderWithApp(
    <Routes>
      <Route path={path} element={page} />
      <Route path="*" element={<p>Another page</p>} />
    </Routes>,
    { route },
  );
}

/** The value shown beside a label in a record page's header. */
export function fact(label: string): HTMLElement {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling as HTMLElement;
}

/** The first cell of each table row under the headings. */
export function firstCells(): (string | null)[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}
