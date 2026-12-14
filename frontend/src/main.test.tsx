import { act, screen } from "@testing-library/react";
import { makeDashboard, SUMMARY } from "./test/dashboardData";
import { META } from "./test/fixtures";
import { fakeApi } from "./test/render";

test("loading the page starts the app in the root element", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  fakeApi({ "/meta": META, "/summary": SUMMARY, "/dashboard": makeDashboard() });
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);

  await act(() => import("./main"));

  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  expect(root).toContainElement(screen.getByRole("navigation", { name: "Sections" }));
});
