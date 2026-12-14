import { META } from "../test/fixtures";
import { isOpenStage, stageLabel } from "./stages";
import type { Meta } from "./types";

const renamed: Meta = {
  ...META,
  stages: META.stages.map((s) => (s.key === "new" ? { ...s, label: "Fresh", is_open: false } : s)),
};

test("the server's stage list decides a stage's label and whether it is open", () => {
  expect(stageLabel(renamed, "new")).toBe("Fresh");
  expect(isOpenStage(renamed, "new")).toBe(false);
});

test("before the stage list arrives, the key stands in", () => {
  expect(stageLabel(undefined, "negotiation")).toBe("Negotiation");
  expect(isOpenStage(undefined, "proposal")).toBe(true);
  expect(isOpenStage(undefined, "won")).toBe(false);
  expect(isOpenStage(undefined, "lost")).toBe(false);
});
