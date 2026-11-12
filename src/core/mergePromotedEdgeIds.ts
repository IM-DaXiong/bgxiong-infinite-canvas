/**
 * mergePromotedEdgeIds — effective promoted 边集合 SSOT（INV-LINK-LAYER-04）
 *
 * 合并：Host 边选中 promoted ∪ 选中节点的入/出 incident edges。
 */

import type { CanvasEdge } from '../types';
import { EMPTY_PROMOTED_EDGE_IDS } from '../render/edgeLayerShared';

export function mergePromotedEdgeIds(
  edges: CanvasEdge[],
  selectedNodeIds: ReadonlySet<string>,
  edgePromotedIds: ReadonlySet<string> | undefined,
): ReadonlySet<string> {
  const edgePromoted = edgePromotedIds ?? EMPTY_PROMOTED_EDGE_IDS;
  if (selectedNodeIds.size === 0) {
    return edgePromoted;
  }
  const merged = new Set(edgePromoted);
  for (const e of edges) {
    if (selectedNodeIds.has(e.fromNodeId) || selectedNodeIds.has(e.toNodeId)) {
      merged.add(e.id);
    }
  }
  return merged;
}
