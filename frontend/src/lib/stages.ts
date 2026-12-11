// Stage colors (Concern 1). The stage list itself comes from GET /api/meta.
import type { Meta, Stage, StageKey } from "./types";

export interface StageStyle {
  color: string; // the fill
  ink: string; // text on light backgrounds
  tint: string; // pale background for pills and column headers
  text: string; // text on the fill
}

export const STAGE_STYLE: Record<StageKey, StageStyle> = {
  new: { color: "#118AB2", ink: "#0E7596", tint: "#E3F1F6", text: "#FFFFFF" },
  qualified: { color: "#FFC145", ink: "#8A5A00", tint: "#FFF6E3", text: "#073B4C" },
  proposal: { color: "#F78C6B", ink: "#B4502F", tint: "#FEEFEA", text: "#073B4C" },
  negotiation: { color: "#073B4C", ink: "#073B4C", tint: "#E1E8EA", text: "#FFFFFF" },
  won: { color: "#06D6A0", ink: "#047A5B", tint: "#E1F9F2", text: "#073B4C" },
  lost: { color: "#5B7A85", ink: "#53707A", tint: "#EBEFF0", text: "#FFFFFF" },
};

export function stageStyle(key: StageKey): StageStyle {
  return STAGE_STYLE[key];
}

export function findStage(meta: Meta | undefined, key: StageKey): Stage | undefined {
  return meta?.stages.find((s) => s.key === key);
}

export function stageLabel(meta: Meta | undefined, key: StageKey): string {
  return findStage(meta, key)?.label ?? key.charAt(0).toUpperCase() + key.slice(1);
}

export function isOpenStage(meta: Meta | undefined, key: StageKey): boolean {
  const stage = findStage(meta, key);
  return stage ? stage.is_open : key !== "won" && key !== "lost";
}

export const STATUS_STYLE = {
  lead: { ink: "#0E7596", tint: "#E3F1F6" },
  qualified: { ink: "#8A5A00", tint: "#FFF6E3" },
  customer: { ink: "#047A5B", tint: "#E1F9F2" },
} as const;

export const ACTIVITY_STYLE = {
  call: { ink: "#0E7596", tint: "#E3F1F6" },
  email: { ink: "#8A5A00", tint: "#FFF6E3" },
  note: { ink: "#B4502F", tint: "#FEEFEA" },
  stage: { ink: "#047A5B", tint: "#E1F9F2" },
} as const;
