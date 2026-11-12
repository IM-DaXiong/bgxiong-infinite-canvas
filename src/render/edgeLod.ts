/**
 * Edge-layer memo compare (INV-IC-PERF-EDGE-02).
 * Path geometry is always bezier (INV-LINK-BEZIER-LOD); no far M L builder.
 */

import type { CanvasEdge } from "../types";
import type { ContentBounds } from "../core/types";
import { EMPTY_SUBMIT_BADGE_EDGE_IDS } from "./edgeLayerShared";

function sameIdSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  for (const id of a) {
    if (!b.has(id)) return false;
  }
  return true;
}

function sameBounds(a: ContentBounds, b: ContentBounds): boolean {
  return (
    a.minX === b.minX &&
    a.minY === b.minY &&
    a.maxX === b.maxX &&
    a.maxY === b.maxY
  );
}

function edgeIdSignature(edges: readonly CanvasEdge[]): string {
  if (edges.length === 0) return "";
  let s = "";
  for (const e of edges) {
    s += e.id;
    s += "\0";
    s += String(e.toPortIndex ?? 0);
    s += "\0";
  }
  return s;
}

/**
 * Minimal port layout slice for EdgeLayer memo (INV-IC-EDGE-PORT-GEO-02).
 * Do not import InputPortLayoutDto here.
 */
export type CanvasEdgePortLayoutSlice = {
  visibleCount: number;
  portYs?: readonly number[] | null;
};

/**
 * Fingerprint of inbound port geometry used by EdgeLayer memo.
 * Missing layout: visibleCount=1, no portYs. Occupied ports are omitted.
 */
export function buildCanvasEdgePortGeometryKey(
  edges: readonly CanvasEdge[],
  layouts: ReadonlyMap<string, CanvasEdgePortLayoutSlice>,
): string {
  if (edges.length === 0) return "";
  let s = "";
  const seenTo = new Set<string>();
  const toOrder: string[] = [];
  for (const e of edges) {
    s += e.id;
    s += "\0";
    s += e.toNodeId;
    s += "\0";
    s += String(e.toPortIndex ?? 0);
    s += "\0";
    if (!seenTo.has(e.toNodeId)) {
      seenTo.add(e.toNodeId);
      toOrder.push(e.toNodeId);
    }
  }
  for (const toId of toOrder) {
    const layout = layouts.get(toId);
    s += toId;
    s += "\0";
    s += String(layout?.visibleCount ?? 1);
    s += "\0";
    const ys = layout?.portYs;
    if (ys && ys.length > 0) {
      s += ys.join(",");
    }
    s += "\0";
  }
  return s;
}

export function previewCanvasEdgePortGeometryLog(
  key: string,
  edges: readonly CanvasEdge[],
  layouts: ReadonlyMap<string, CanvasEdgePortLayoutSlice>,
): { keyPreview: string; toNodeId: string | null; visibleCount: number } {
  const toNodeId = edges[0]?.toNodeId ?? null;
  const visibleCount = toNodeId == null ? 0 : (layouts.get(toNodeId)?.visibleCount ?? 1);
  const keyPreview = key.length > 160 ? `${key.slice(0, 160)}...len=${key.length}` : key;
  return { keyPreview, toNodeId, visibleCount };
}

/** Fields that participate in EdgeLayer memo. renderEdge is intentionally omitted. */
export type EdgeLayerMemoInput = {
  tier: "under" | "over";
  promotedEdgeIds: ReadonlySet<string>;
  edges: CanvasEdge[];
  cw: number;
  ch: number;
  visibleIdsEffective: Set<string>;
  renderContentBounds: ContentBounds;
  dragPositions: Record<string, { x: number; y: number }>;
  isPostCommitFrozen: boolean;
  isNodeDragActive: boolean;
  postCommitFreezePositions: Record<string, { x: number; y: number }> | null;
  frozenPositions: Map<string, { x: number; y: number }>;
  positionMap: Map<string, { x: number; y: number }>;
  edgeNodeSnapshotMap: Map<string, unknown>;
  scale: number;
  useViewportStrokeWidths?: boolean;
  detailLodFrozen?: boolean;
  /** INV-IC-EDGE-PORT-GEO-01: inbound visibleCount / portYs / toPortIndex fingerprint. */
  edgePortGeometryKey?: string;
  /** INV-LINK-EDGE-BADGE-25: capsule edge set; must not rely on renderEdge identity. */
  submitBadgeEdgeIds?: ReadonlySet<string>;
  submitBadgeContentKey?: string;
};

/**
 * INV-IC-PERF-EDGE-02: skip remap on pan. Ignores renderEdge identity (renderEdgeRef).
 * INV-IC-EDGE-PORT-GEO-03: still ignores renderEdge; compares edgePortGeometryKey.
 */
export function edgeLayerPropsEqual(
  prev: EdgeLayerMemoInput,
  next: EdgeLayerMemoInput,
): boolean {
  if (prev.tier !== next.tier) return false;
  if (prev.scale !== next.scale) return false;
  if (prev.useViewportStrokeWidths !== next.useViewportStrokeWidths) return false;
  if (prev.cw !== next.cw) return false;
  if (prev.ch !== next.ch) return false;
  if (prev.detailLodFrozen !== next.detailLodFrozen) return false;
  if (prev.isPostCommitFrozen !== next.isPostCommitFrozen) return false;
  if (prev.isNodeDragActive !== next.isNodeDragActive) return false;
  if (prev.edgePortGeometryKey !== next.edgePortGeometryKey) return false;
  if (prev.edges !== next.edges && edgeIdSignature(prev.edges) !== edgeIdSignature(next.edges)) {
    return false;
  }
  if (!sameIdSet(prev.promotedEdgeIds, next.promotedEdgeIds)) return false;
  const prevBadge = prev.submitBadgeEdgeIds ?? EMPTY_SUBMIT_BADGE_EDGE_IDS;
  const nextBadge = next.submitBadgeEdgeIds ?? EMPTY_SUBMIT_BADGE_EDGE_IDS;
  if (!sameIdSet(prevBadge, nextBadge)) return false;
  if (prev.submitBadgeContentKey !== next.submitBadgeContentKey) return false;
  if (prev.visibleIdsEffective !== next.visibleIdsEffective) return false;
  if (!sameBounds(prev.renderContentBounds, next.renderContentBounds)) return false;
  if (prev.dragPositions !== next.dragPositions) return false;
  if (prev.postCommitFreezePositions !== next.postCommitFreezePositions) return false;
  if (prev.frozenPositions !== next.frozenPositions) return false;
  if (prev.positionMap !== next.positionMap) return false;
  if (prev.edgeNodeSnapshotMap !== next.edgeNodeSnapshotMap) return false;
  return true;
}
