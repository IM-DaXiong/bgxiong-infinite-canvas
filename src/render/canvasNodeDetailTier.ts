/**
 * INV-IC-DETAIL-01~03: far-zoom silhouette tier SSOT (CSS px + scale gate, no DPR).
 * INV-LINK-EDGE-BADGE-19~22: edge submit-chrome LOD uses the same ENTER/EXIT *scale*
 * constants (not projected CSS px). Function lives here so lod ssot keeps constants
 * in this file only.
 */

import type { CanvasNodeDetailTier, CanvasNodeSilhouetteKind } from "../types";
import { log } from "../core/diagnostics";

export const CANVAS_NODE_SILHOUETTE_ENTER_CSS_PX = 80;
export const CANVAS_NODE_SILHOUETTE_EXIT_CSS_PX = 96;
export const CANVAS_NODE_SILHOUETTE_ENTER_SCALE = 0.5;
export const CANVAS_NODE_SILHOUETTE_EXIT_SCALE = 0.58;
export const CANVAS_NODE_SILHOUETTE_LABEL_MIN_CSS_PX = 48;
/** Below this projected max edge, silhouette is fill-only (INV-DENSE-CANVAS-SCALE-02). */
export const CANVAS_NODE_SILHOUETTE_MICRO_CSS_PX = 12;

const SILHOUETTE_KINDS = new Set<CanvasNodeSilhouetteKind>([
  "image",
  "video",
  "audio",
  "dialogue",
  "text",
  "other",
]);

export function isCanvasNodeSilhouetteKind(kind: string): kind is CanvasNodeSilhouetteKind {
  return SILHOUETTE_KINDS.has(kind as CanvasNodeSilhouetteKind);
}

export function computeProjectedCssMaxEdgePx(
  width: number,
  height: number,
  scale: number,
): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(scale) || scale <= 0) {
    return Number.NaN;
  }
  return Math.max(width, height) * scale;
}

export function resolveCanvasNodeDetailTier(input: {
  previousTier: CanvasNodeDetailTier | undefined;
  projectedCssMaxEdgePx: number;
  scale: number;
  enabled: boolean;
  frozen: boolean;
  hasResolver: boolean;
}): CanvasNodeDetailTier {
  if (!input.enabled || !input.hasResolver) return "content";
  if (!Number.isFinite(input.projectedCssMaxEdgePx) || !Number.isFinite(input.scale) || input.scale <= 0) {
    return "content";
  }
  if (input.frozen) return input.previousTier ?? "content";
  if (input.previousTier === "silhouette") {
    if (
      input.scale >= CANVAS_NODE_SILHOUETTE_EXIT_SCALE
      || input.projectedCssMaxEdgePx >= CANVAS_NODE_SILHOUETTE_EXIT_CSS_PX
    ) {
      return "content";
    }
    return "silhouette";
  }
  if (
    input.scale < CANVAS_NODE_SILHOUETTE_ENTER_SCALE
    && input.projectedCssMaxEdgePx < CANVAS_NODE_SILHOUETTE_ENTER_CSS_PX
  ) {
    return "silhouette";
  }
  return "content";
}

/** INV-LINK-EDGE-BADGE-19: overlay vs stroke-only (viewport scale, not node projected size). */
export type CanvasEdgeChromeTier = "full" | "strokeOnly";

export function resolveCanvasEdgeChromeTier(input: {
  previousTier: CanvasEdgeChromeTier | undefined;
  scale: number;
}): CanvasEdgeChromeTier {
  if (!Number.isFinite(input.scale) || input.scale <= 0) return "full";
  if (input.previousTier === "strokeOnly") {
    return input.scale >= CANVAS_NODE_SILHOUETTE_EXIT_SCALE ? "full" : "strokeOnly";
  }
  return input.scale < CANVAS_NODE_SILHOUETTE_ENTER_SCALE ? "strokeOnly" : "full";
}

export function pruneDetailTierLatch(
  latch: Map<string, CanvasNodeDetailTier>,
  liveIds: ReadonlySet<string>,
): void {
  for (const id of [...latch.keys()]) {
    if (!liveIds.has(id)) latch.delete(id);
  }
}

export function maybeLogDetailTierTransition(
  throttleAtByKey: Map<string, number>,
  nodeId: string,
  prev: CanvasNodeDetailTier | undefined,
  next: CanvasNodeDetailTier,
  extra: Record<string, unknown>,
  nowMs = Date.now(),
): void {
  if (prev === next || (prev == null && next === "content")) return;
  const dir = next === "silhouette" ? "enter_silhouette" : "exit_silhouette";
  const key = `${nodeId}:${dir}`;
  const last = throttleAtByKey.get(key) ?? 0;
  if (nowMs - last < 500) return;
  throttleAtByKey.set(key, nowMs);
  if (throttleAtByKey.size > 512) {
    for (const [k, at] of [...throttleAtByKey]) {
      if (nowMs - at > 60_000) throttleAtByKey.delete(k);
    }
  }
  log("CANVAS_NODE_DETAIL", dir, { nodeId, ...extra });
}
