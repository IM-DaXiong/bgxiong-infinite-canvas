/**
 * InfiniteCanvasNodeLayer — 节点层（K7.3）
 *
 * z-order follows drag recency without moving mounted media DOM.
 */

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type {
  CanvasNode,
  CanvasNodeDetailTier,
  CanvasNodeSilhouetteContextMenuEvent,
  CanvasNodeSilhouetteVm,
  CanvasTileResizeMode,
  CanvasViewport,
  NodeRenderProps,
} from '../types';
import { CanvasNodeShell } from './CanvasNodeShell';
import type { ContentBounds } from '../core/types';
import { computeWorldViewportRect, isCanvasNodeInViewport } from '../core/worldViewportRect';
import {
  computeProjectedCssMaxEdgePx,
  isCanvasNodeSilhouetteKind,
  maybeLogDetailTierTransition,
  pruneDetailTierLatch,
  resolveCanvasNodeDetailTier,
} from './canvasNodeDetailTier';
import { logError } from '../core/diagnostics';

export interface InfiniteCanvasNodeLayerProps<T> {
  nodesWithPlaceholder: Array<{ node: CanvasNode<T>; placeholder: boolean }>;
  nodeLastDraggedAt: Record<string, number>;
  renderContentBounds: ContentBounds;
  dragPositions: Record<string, { x: number; y: number }>;
  isPostCommitFrozen: boolean;
  isNodeDragActive: boolean;
  postCommitFreezePositions: Record<string, { x: number; y: number } | null> | null;
  frozenPositions: Map<string, { x: number; y: number }>;
  boxSelectedNodeIds: Set<string>;
  draggingId: string | null;
  scale: number;
  viewport: CanvasViewport;
  hostWidth: number;
  hostHeight: number;
  /** false 时乐观 inViewport=true（对齐 windowing bypass；避免 hostSize=0 误伤 content-visibility） */
  hostSizeReady?: boolean;
  isMarqueeActive: boolean;
  nodeRendererUsesMarqueeState?: boolean;
  isMiddlePanning: boolean;
  renderNode: (props: NodeRenderProps<T>) => ReactNode;
  renderPlaceholder?: (node: CanvasNode<T>, isNew: boolean) => ReactNode;
  startResize: (nodeId: string, e: React.PointerEvent, mode?: CanvasTileResizeMode) => void;
  resizeNodeId: string | null;
  resizeDimensions: { width: number; height: number } | null;
  /** INV-CANVAS-TILE-RESET：尺寸还原动画覆盖（resize 优先） */
  resetSizeNodeId?: string | null;
  resetSizeDimensions?: { width: number; height: number } | null;
  detailLodEnabled?: boolean;
  detailLodFrozen?: boolean;
  resolveNodeSilhouetteVm?: (node: CanvasNode<T>) => CanvasNodeSilhouetteVm;
  onSilhouetteNodeContextMenu?: (event: CanvasNodeSilhouetteContextMenuEvent) => void;
}

function readSilhouetteVm<T>(
  node: CanvasNode<T>,
  resolve?: (n: CanvasNode<T>) => CanvasNodeSilhouetteVm,
): CanvasNodeSilhouetteVm | undefined {
  if (!resolve) return undefined;
  try {
    const vm = resolve(node);
    if (!vm || typeof vm.label !== "string" || !isCanvasNodeSilhouetteKind(vm.kind)) return undefined;
    return vm;
  } catch (err) {
    logError("CANVAS_NODE_DETAIL", "resolve_vm_failed", { nodeId: node.id, err: String(err) });
    return undefined;
  }
}

export function InfiniteCanvasNodeLayer<T>({
  nodesWithPlaceholder,
  nodeLastDraggedAt,
  renderContentBounds,
  dragPositions,
  isPostCommitFrozen,
  isNodeDragActive,
  postCommitFreezePositions,
  frozenPositions,
  boxSelectedNodeIds,
  draggingId,
  scale,
  viewport,
  hostWidth,
  hostHeight,
  hostSizeReady = true,
  isMarqueeActive,
  nodeRendererUsesMarqueeState = true,
  isMiddlePanning,
  renderNode,
  renderPlaceholder,
  startResize,
  resizeNodeId,
  resizeDimensions,
  resetSizeNodeId = null,
  resetSizeDimensions = null,
  detailLodEnabled = true,
  detailLodFrozen = false,
  resolveNodeSilhouetteVm,
  onSilhouetteNodeContextMenu,
}: InfiniteCanvasNodeLayerProps<T>) {
  const tierLatchRef = useRef<Map<string, CanvasNodeDetailTier>>(new Map());
  const logThrottleRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const latch = tierLatchRef.current;
    const throttle = logThrottleRef.current;
    return () => {
      latch.clear();
      throttle.clear();
    };
  }, []);

  const sortedNodes = useMemo(
    () =>
      nodesWithPlaceholder
        .slice()
        .sort(
          (a, b) =>
            (nodeLastDraggedAt[a.node.id] ?? 0) - (nodeLastDraggedAt[b.node.id] ?? 0),
        ),
    [nodesWithPlaceholder, nodeLastDraggedAt],
  );
  const { stackRanks, mountedNodes } = useMemo(
    () => ({
      stackRanks: new Map(sortedNodes.map(({ node }, index) => [node.id, index + 1])),
      // Spatial queries may reorder identical visible ids after drag/pan. Keep DOM
      // order independent of both query order and paint rank so media never moves.
      mountedNodes: sortedNodes.slice().sort((a, b) => a.node.id < b.node.id ? -1 : a.node.id > b.node.id ? 1 : 0),
    }),
    [sortedNodes],
  );

  const liveIds = useMemo(() => {
    const ids = new Set<string>();
    for (const row of nodesWithPlaceholder) ids.add(row.node.id);
    return ids;
  }, [nodesWithPlaceholder]);
  pruneDetailTierLatch(tierLatchRef.current, liveIds);

  const strictViewportRect = useMemo(
    () =>
      computeWorldViewportRect({
        viewport,
        hostWidth,
        hostHeight,
        worldLayerOriginX: renderContentBounds.minX,
        worldLayerOriginY: renderContentBounds.minY,
        bufferScreenPx: 0,
      }),
    [
      viewport.panX,
      viewport.panY,
      viewport.scale,
      hostWidth,
      hostHeight,
      renderContentBounds.minX,
      renderContentBounds.minY,
    ],
  );

  const hasResolver = typeof resolveNodeSilhouetteVm === "function";

  return (
    <div data-canvas-node-layer style={{ position: 'absolute', left: 0, top: 0, zIndex: 1 }}>
      {mountedNodes.map(({ node, placeholder }) => {
        const postFreezePos = isPostCommitFrozen
          ? postCommitFreezePositions?.[node.id]
          : undefined;
        const frozenPos = frozenPositions.get(node.id);
        const basePos = isNodeDragActive
          ? (frozenPos ?? { x: node.x, y: node.y })
          : { x: node.x, y: node.y };
        const effectivePos = dragPositions[node.id] ?? postFreezePos ?? basePos;
        const isSel = boxSelectedNodeIds.has(node.id);
        const isDrag = draggingId === node.id;
        const isDragParticipant = isNodeDragActive && (isDrag || dragPositions[node.id] != null);
        const relX = effectivePos.x - renderContentBounds.minX;
        const relY = effectivePos.y - renderContentBounds.minY;
        const isThisResizing = resizeNodeId === node.id;
        const isThisResetSizing =
          !isThisResizing
          && resetSizeNodeId === node.id
          && resetSizeDimensions != null;
        const nodeWidth = isThisResizing && resizeDimensions
          ? resizeDimensions.width
          : isThisResetSizing
            ? resetSizeDimensions.width
            : node.width;
        const nodeHeight = isThisResizing && resizeDimensions
          ? resizeDimensions.height
          : isThisResetSizing
            ? resetSizeDimensions.height
            : node.height;
        const strictInViewport = isCanvasNodeInViewport(
          { x: effectivePos.x, y: effectivePos.y, width: nodeWidth, height: nodeHeight },
          strictViewportRect,
        );
        const effectiveInViewport = hostSizeReady ? strictInViewport : true;

        let detailTier: CanvasNodeDetailTier = "content";
        let silhouetteVm: CanvasNodeSilhouetteVm | undefined;
        if (!placeholder) {
          const projected = computeProjectedCssMaxEdgePx(nodeWidth, nodeHeight, scale);
          const prev = tierLatchRef.current.get(node.id);
          const tierFrozen =
            detailLodFrozen
            || isDrag
            || isDragParticipant
            || isThisResizing
            || isThisResetSizing
            || isMiddlePanning
            || isMarqueeActive;
          detailTier = resolveCanvasNodeDetailTier({
            previousTier: prev,
            projectedCssMaxEdgePx: projected,
            scale,
            enabled: detailLodEnabled,
            frozen: tierFrozen,
            hasResolver,
          });
          if (detailTier === "silhouette") {
            silhouetteVm = readSilhouetteVm(node, resolveNodeSilhouetteVm);
            if (!silhouetteVm) detailTier = "content";
          }
          maybeLogDetailTierTransition(logThrottleRef.current, node.id, prev, detailTier, {
            projectedCssMaxEdgePx: projected,
            scale,
            reason: tierFrozen ? "frozen" : "threshold",
          });
          tierLatchRef.current.set(node.id, detailTier);
        }

        return (
          <CanvasNodeShell
            key={node.id}
            node={node}
            relX={relX}
            relY={relY}
            nodeWidth={nodeWidth}
            nodeHeight={nodeHeight}
            isSel={isSel}
            isDrag={isDrag}
            isDragParticipant={isDragParticipant}
            stackOrder={(isDrag ? 2 : isSel ? 1 : 0) * sortedNodes.length + (stackRanks.get(node.id) ?? 1)}
            isThisResizing={isThisResizing}
            isSizeAnimating={isThisResetSizing}
            scale={scale}
            inViewport={effectiveInViewport}
            isMiddlePanning={isMiddlePanning}
            isMarqueeActive={nodeRendererUsesMarqueeState && isMarqueeActive}
            placeholder={placeholder}
            detailTier={detailTier}
            silhouetteVm={silhouetteVm}
            onSilhouetteNodeContextMenu={onSilhouetteNodeContextMenu}
            renderNode={renderNode}
            renderPlaceholder={renderPlaceholder}
            resolveNodeSilhouetteVm={resolveNodeSilhouetteVm}
            startResize={startResize}
          />
        );
      })}
    </div>
  );
}
