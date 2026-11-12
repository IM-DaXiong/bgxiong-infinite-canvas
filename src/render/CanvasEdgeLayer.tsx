/**
 * CanvasEdgeLayer — 边 SVG 层（K7 性能 · INV-LINK-LAYER · INV-IC-PERF-EDGE-02 · INV-LINK-BEZIER-LOD）
 *
 * tier=under：默认连线，z=CANVAS_EDGE_LAYER_Z_UNDER，在节点下方穿过。
 * tier=over：promotedEdgeIds 内的选中/框选边，z=CANVAS_EDGE_LAYER_Z_PROMOTED。
 * under / over 形状同一 SSOT（buildPortStubBezierPath）；promoted 只控层级与描边。
 */

import { memo, useRef, type ReactNode } from "react";
import type { CanvasEdge, CanvasNode, EdgeRenderProps } from "../types";
import { DefaultEdge } from "../components/DefaultEdge";
import { CanvasEdgeItem } from "./CanvasEdgeItem";
import type { ContentBounds } from "../core/types";
import { CANVAS_EDGE_LAYER_Z_PROMOTED, CANVAS_EDGE_LAYER_Z_UNDER } from "../constants";
import { canvasPerfBump } from "../core/canvasPerfProbe";
import { edgeLayerPropsEqual, type EdgeLayerMemoInput } from "./edgeLod";

export type CanvasEdgeLayerTier = "under" | "over";

export interface CanvasEdgeLayerProps<T> {
  tier: CanvasEdgeLayerTier;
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
  edgeNodeSnapshotMap: Map<string, CanvasNode<T>>;
  scale: number;
  useViewportStrokeWidths?: boolean;
  renderEdge?: (props: EdgeRenderProps) => ReactNode;
  detailLodFrozen?: boolean;
  edgePortGeometryKey?: string;
  submitBadgeEdgeIds?: ReadonlySet<string>;
  submitBadgeContentKey?: string;
}

function edgeBelongsInTier(
  edgeId: string,
  tier: CanvasEdgeLayerTier,
  promotedEdgeIds: ReadonlySet<string>,
): boolean {
  const promoted = promotedEdgeIds.has(edgeId);
  return tier === "over" ? promoted : !promoted;
}

function CanvasEdgeLayerInner<T>({
  tier,
  promotedEdgeIds,
  edges,
  cw,
  ch,
  visibleIdsEffective,
  renderContentBounds,
  dragPositions,
  isPostCommitFrozen,
  isNodeDragActive,
  postCommitFreezePositions,
  frozenPositions,
  positionMap,
  edgeNodeSnapshotMap,
  scale,
  useViewportStrokeWidths,
  renderEdge,
  submitBadgeEdgeIds,
}: CanvasEdgeLayerProps<T>) {
  const renderEdgeRef = useRef(renderEdge);
  renderEdgeRef.current = renderEdge;

  canvasPerfBump("edgeLayerCommit");

  const getEdgePos = (nodeId: string): { x: number; y: number } | null => {
    const dp = dragPositions[nodeId];
    if (dp) return dp;
    if (isPostCommitFrozen) {
      const pf = postCommitFreezePositions?.[nodeId];
      if (pf) return pf;
    }
    if (isNodeDragActive) {
      const f = frozenPositions.get(nodeId);
      if (f) return f;
    }
    return positionMap.get(nodeId) ?? null;
  };

  const stableRenderEdge = (props: EdgeRenderProps) => {
    const fn = renderEdgeRef.current;
    if (fn) return fn(props);
    return (
      <DefaultEdge
        key={props.edge.id}
        edge={props.edge}
        from={props.fromPosition}
        to={props.toPosition}
        scale={props.scale}
        showFlow={submitBadgeEdgeIds?.has(props.edge.id)}
      />
    );
  };

  if (edges.length === 0) return null;
  if (tier === "over" && promotedEdgeIds.size === 0) return null;

  const zIndex = tier === "over" ? CANVAS_EDGE_LAYER_Z_PROMOTED : CANVAS_EDGE_LAYER_Z_UNDER;

  type LaidOut = {
    edge: CanvasEdge;
    fromRel: { x: number; y: number };
    toRel: { x: number; y: number };
    fromNode: CanvasNode<T> | undefined;
    toNode: CanvasNode<T> | undefined;
  };
  const laidOut: LaidOut[] = [];
  for (const edge of edges) {
    if (!edgeBelongsInTier(edge.id, tier, promotedEdgeIds)) continue;
    if (!visibleIdsEffective.has(edge.fromNodeId) && !visibleIdsEffective.has(edge.toNodeId)) {
      continue;
    }
    const fromPos = getEdgePos(edge.fromNodeId);
    const toPos = getEdgePos(edge.toNodeId);
    if (!fromPos || !toPos) continue;
    laidOut.push({
      edge,
      fromRel: { x: fromPos.x - renderContentBounds.minX, y: fromPos.y - renderContentBounds.minY },
      toRel: { x: toPos.x - renderContentBounds.minX, y: toPos.y - renderContentBounds.minY },
      fromNode: edgeNodeSnapshotMap.get(edge.fromNodeId),
      toNode: edgeNodeSnapshotMap.get(edge.toNodeId),
    });
  }

  const renderBezierItem = (row: LaidOut) => {
    if (renderEdge) {
      return (
        <CanvasEdgeItem
          key={row.edge.id}
          edge={row.edge}
          fromRel={row.fromRel}
          toRel={row.toRel}
          scale={scale}
          useViewportStrokeWidths={useViewportStrokeWidths}
          fromNode={row.fromNode}
          toNode={row.toNode}
          layerPromotedStroke={tier === "over"}
          renderEdge={stableRenderEdge}
        />
      );
    }
    return <DefaultEdge key={row.edge.id} edge={row.edge} from={row.fromRel} to={row.toRel} scale={scale} showFlow={submitBadgeEdgeIds?.has(row.edge.id)} />;
  };

  return (
    <svg
      width={cw}
      height={ch}
      style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none", zIndex }}
      aria-hidden
    >
      {laidOut.map(renderBezierItem)}
    </svg>
  );
}

function compareEdgeLayer(
  prev: CanvasEdgeLayerProps<unknown>,
  next: CanvasEdgeLayerProps<unknown>,
): boolean {
  return edgeLayerPropsEqual(prev as EdgeLayerMemoInput, next as EdgeLayerMemoInput);
}

export const CanvasEdgeLayer = memo(CanvasEdgeLayerInner, compareEdgeLayer) as typeof CanvasEdgeLayerInner;
