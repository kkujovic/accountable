// Stage colors (Concern 1). The stage list itself comes from GET /api/meta.
import type { Meta, Stage, StageKey } from "./types";

export interface StageStyle {
  color: string; // the fill
  ink: string; // text on a page, panel or tint
  tint: string; // soft background for pills and column headers
  text: string; // text on the fill
}

export const STAGE_STYLE: Record<StageKey, StageStyle> = {
  new: {
    color: "var(--color-cerulean)",
    ink: "var(--color-cerulean-ink)",
    tint: "var(--color-cerulean-tint)",
    text: "var(--color-on-fill)",
  },
  qualified: {
    color: "var(--color-marigold)",
    ink: "var(--color-marigold-ink)",
    tint: "var(--color-marigold-tint)",
    text: "var(--color-midnight)",
  },
  proposal: {
    color: "var(--color-coral)",
    ink: "var(--color-coral-ink)",
    tint: "var(--color-coral-tint)",
    text: "var(--color-midnight)",
  },
  negotiation: {
    color: "var(--color-negotiation)",
    ink: "var(--color-negotiation-ink)",
    tint: "var(--color-negotiation-tint)",
    text: "var(--color-on-negotiation)",
  },
  won: {
    color: "var(--color-sea)",
    ink: "var(--color-sea-ink)",
    tint: "var(--color-sea-tint)",
    text: "var(--color-midnight)",
  },
  lost: {
    color: "var(--color-slate)",
    ink: "var(--color-ink-muted)",
    tint: "var(--color-slate-tint)",
    text: "var(--color-on-fill)",
  },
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
  lead: { ink: "var(--color-cerulean-ink)", tint: "var(--color-cerulean-tint)" },
  qualified: { ink: "var(--color-marigold-ink)", tint: "var(--color-marigold-tint)" },
  customer: { ink: "var(--color-sea-ink)", tint: "var(--color-sea-tint)" },
} as const;

export const ACTIVITY_STYLE = {
  call: { ink: "var(--color-cerulean-ink)", tint: "var(--color-cerulean-tint)" },
  email: { ink: "var(--color-marigold-ink)", tint: "var(--color-marigold-tint)" },
  note: { ink: "var(--color-coral-ink)", tint: "var(--color-coral-tint)" },
  stage: { ink: "var(--color-sea-ink)", tint: "var(--color-sea-tint)" },
} as const;
