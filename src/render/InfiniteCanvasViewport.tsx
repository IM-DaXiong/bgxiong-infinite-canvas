/**
 * InfiniteCanvasViewport — IC 世界层视口组件（K7.2 + K7.3）
 *
 * 职责：grid · 世界层 transform · 边层 · 节点层 · 框选 overlay
 */

import { useMemo } from 'react';
import { InputClusterScope } from '../components/canvas-connector/inputClusterMotion';
import type { Context, CSSProperties, ReactNode, RefObject } from 'react';
import type {
  CanvasNode,
  CanvasEdge,
  CanvasViewport,
  CanvasNodeSilhouetteContextMenuEvent,
  CanvasNodeSilhouetteVm,
  NodeRenderProps,
  EdgeRenderProps,
} from '../types';
import { resolveWorldLayerContainStyle } from './worldLayerContainStyle';
import { CanvasViewportScaleContext } from '../canvas-chrome/CanvasViewportScaleContext';
import { CanvasGridBackground } from '../components/CanvasGridBackground';
import type { ContentBounds } from '../core/types';
import { CanvasEdgeLayer } from './CanvasEdgeLayer';
import { InfiniteCanvasNodeLayer } from './InfiniteCanvasNodeLayer';
import { EMPTY_PROMOTED_EDGE_IDS, EMPTY_SUBMIT_BADGE_EDGE_IDS } from './edgeLayerShared';
import { CANVAS_NODE_SILHOUETTE_ENTER_SCALE } from './canvasNodeDetailTier';
import { EDGE_HIT_WIDTH_PX, EDGE_SELECTED_WIDTH_PX, EDGE_VISIBLE_WIDTH_PX } from '../domain/canvas-connector/visual/tokens';
import { edgeStrokeWorldPx } from '../domain/canvas-connector/geometry/edgeStrokeWidth';

interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface InfiniteCanvasViewportProps<T> {
  viewport: CanvasViewport;
  worldLayerRef: RefObject<HTMLDivElement | null>;
  worldLayerScaleContext?: Context<number>;
  renderContentBounds: ContentBounds;
  hostWidth: number;
  hostHeight: number;
  hostSizeReady?: boolean;
  cw: number;
  ch: number;
  showGrid: boolean;
  gridSize: number;
  dotPattern: boolean;
  edges: CanvasEdge[];
  visibleIdsEffective: Set<string>;
  dragPositions: Record<string, { x: number; y: number }>;
  isPostCommitFrozen: boolean;
  isNodeDragActive: boolean;
  postCommitFreezePositions: Record<string, { x: number; y: number }> | null;
  frozenPositions: Map<string, { x: number; y: number }>;
  positionMap: Map<string, { x: number; y: number }>;
  edgeNodeSnapshotMap: Map<string, CanvasNode<T>>;
  renderEdge?: (props: EdgeRenderProps) => ReactNode;
  useViewportEdgeStrokeWidths?: boolean;
  /** INV-IC-EDGE-PORT-GEO: inbound port geometry fingerprint for EdgeLayer memo. */
  edgePortGeometryKey?: string;
  promotedEdgeIds?: ReadonlySet<string>;
  submitBadgeEdgeIds?: ReadonlySet<string>;
  submitBadgeContentKey?: string;
  nodesWithPlaceholder: Array<{ node: CanvasNode<T>; placeholder: boolean }>;
  renderNode: (props: NodeRenderProps<T>) => ReactNode;
  renderPlaceholder?: (node: CanvasNode<T>, isNew: boolean) => ReactNode;
  boxSelectedNodeIds: Set<string>;
  draggingId: string | null;
  isMarqueeActive: boolean;
  nodeRendererUsesMarqueeState?: boolean;
  isMiddlePanning: boolean;
  nodeLastDraggedAt: Record<string, number>;
  startResize: (nodeId: string, e: React.PointerEvent, mode?: import('../types').CanvasTileResizeMode) => void;
  resizeNodeId: string | null;
  resizeDimensions: { width: number; height: number } | null;
  /** INV-CANVAS-TILE-RESET：尺寸还原动画覆盖（resize 优先） */
  resetSizeNodeId?: string | null;
  resetSizeDimensions?: { width: number; height: number } | null;
  marqueeRectState: MarqueeRect | null;
  detailLodEnabled?: boolean;
  detailLodFrozen?: boolean;
  resolveNodeSilhouetteVm?: (node: CanvasNode<T>) => CanvasNodeSilhouetteVm;
  onSilhouetteNodeContextMenu?: (event: CanvasNodeSilhouetteContextMenuEvent) => void;
}

export function InfiniteCanvasViewport<T>({
  viewport,
  worldLayerRef,
  worldLayerScaleContext: HostScaleContext,
  renderContentBounds,
  hostWidth,
  hostHeight,
  hostSizeReady = true,
  cw,
  ch,
  showGrid,
  gridSize,
  dotPattern,
  edges,
  visibleIdsEffective,
  dragPositions,
  isPostCommitFrozen,
  isNodeDragActive,
  postCommitFreezePositions,
  frozenPositions,
  positionMap,
  edgeNodeSnapshotMap,
  renderEdge,
  useViewportEdgeStrokeWidths,
  edgePortGeometryKey,
  promotedEdgeIds = EMPTY_PROMOTED_EDGE_IDS,
  submitBadgeEdgeIds = EMPTY_SUBMIT_BADGE_EDGE_IDS,
  submitBadgeContentKey,
  nodesWithPlaceholder,
  renderNode,
  renderPlaceholder,
  boxSelectedNodeIds,
  draggingId,
  isMarqueeActive,
  nodeRendererUsesMarqueeState,
  isMiddlePanning,
  nodeLastDraggedAt,
  startResize,
  resizeNodeId,
  resizeDimensions,
  resetSizeNodeId = null,
  resetSizeDimensions = null,
  marqueeRectState,
  detailLodEnabled,
  detailLodFrozen,
  resolveNodeSilhouetteVm,
  onSilhouetteNodeContextMenu,
}: InfiniteCanvasViewportProps<T>) {
  const scale = Number.isFinite(viewport.scale) && viewport.scale > 0 ? viewport.scale : 1;
  const highlightStyle = { '--canvas-node-highlight-scale': scale } as CSSProperties;
  // Far-zoom screenConstant anchors are fixed in world space and the motion layer is hidden.
  // The world transform and inherited stroke widths can change without rebuilding the paths.
  const useViewportStrokeWidths = Boolean(renderEdge && useViewportEdgeStrokeWidths && scale < CANVAS_NODE_SILHOUETTE_ENTER_SCALE);
  const edgeStrokeStyle = useViewportStrokeWidths ? {
    '--ic-edge-hit-width': `${EDGE_HIT_WIDTH_PX / Math.max(scale, 0.001)}px`,
    '--ic-edge-visible-width': `${edgeStrokeWorldPx(EDGE_VISIBLE_WIDTH_PX, scale)}px`,
    '--ic-edge-selected-width': `${edgeStrokeWorldPx(EDGE_SELECTED_WIDTH_PX, scale)}px`,
    '--ic-edge-duplicate-width': `${edgeStrokeWorldPx(EDGE_SELECTED_WIDTH_PX + 2, scale)}px`,
  } as CSSProperties : undefined;
  const edgeLayerCommon = {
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
    scale: useViewportStrokeWidths ? CANVAS_NODE_SILHOUETTE_ENTER_SCALE / 2 : viewport.scale,
    useViewportStrokeWidths,
    renderEdge,
    edgePortGeometryKey,
    promotedEdgeIds,
    submitBadgeEdgeIds,
    submitBadgeContentKey,
    detailLodFrozen,
  };

  const clusterScope = useMemo(() => ({}), []);
  const worldLayers = (
    <InputClusterScope.Provider value={clusterScope}>
      <CanvasEdgeLayer tier="under" {...edgeLayerCommon} />
      <InfiniteCanvasNodeLayer
        nodesWithPlaceholder={nodesWithPlaceholder}
        nodeLastDraggedAt={nodeLastDraggedAt}
        renderContentBounds={renderContentBounds}
        dragPositions={dragPositions}
        isPostCommitFrozen={isPostCommitFrozen}
        isNodeDragActive={isNodeDragActive}
        postCommitFreezePositions={postCommitFreezePositions}
        frozenPositions={frozenPositions}
        boxSelectedNodeIds={boxSelectedNodeIds}
        draggingId={draggingId}
        scale={viewport.scale}
        viewport={viewport}
        hostWidth={hostWidth}
        hostHeight={hostHeight}
        hostSizeReady={hostSizeReady}
        isMarqueeActive={isMarqueeActive}
        nodeRendererUsesMarqueeState={nodeRendererUsesMarqueeState}
        isMiddlePanning={isMiddlePanning}
        renderNode={renderNode}
        renderPlaceholder={renderPlaceholder}
        startResize={startResize}
        resizeNodeId={resizeNodeId}
        resizeDimensions={resizeDimensions}
        resetSizeNodeId={resetSizeNodeId}
        resetSizeDimensions={resetSizeDimensions}
        detailLodEnabled={detailLodEnabled}
        detailLodFrozen={detailLodFrozen}
        resolveNodeSilhouetteVm={resolveNodeSilhouetteVm}
        onSilhouetteNodeContextMenu={onSilhouetteNodeContextMenu}
      />
      {promotedEdgeIds.size > 0 ? (
        <CanvasEdgeLayer tier="over" {...edgeLayerCommon} />
      ) : null}
    </InputClusterScope.Provider>
  );

  return (
    <>
      {showGrid && (
        <CanvasGridBackground
          panX={viewport.panX}
          panY={viewport.panY}
          scale={viewport.scale}
          gridSize={gridSize}
          dotPattern={dotPattern}
        />
      )}

      <div
        ref={worldLayerRef}
        data-ic-world-layer
        style={{
          position: 'absolute',
          transformOrigin: '0 0',
          transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.scale})`,
          width: cw,
          height: ch,
          left: renderContentBounds.minX,
          top: renderContentBounds.minY,
          ...(resolveWorldLayerContainStyle()),
          ...edgeStrokeStyle,
          ...highlightStyle,
        }}
      >
        <CanvasViewportScaleContext.Provider value={scale}>
          {HostScaleContext ? (
            <HostScaleContext.Provider value={scale}>{worldLayers}</HostScaleContext.Provider>
          ) : worldLayers}
        </CanvasViewportScaleContext.Provider>
      </div>

      {marqueeRectState && marqueeRectState.width > 0 && marqueeRectState.height > 0 && (
        <div
          style={{
            position: 'fixed',
            left: marqueeRectState.left,
            top: marqueeRectState.top,
            width: marqueeRectState.width,
            height: marqueeRectState.height,
            border: '1px dashed var(--primary)',
            background: 'color-mix(in srgb, var(--primary) 14%, transparent)',
            pointerEvents: 'none',
            zIndex: 10005,
          }}
        />
      )}
    </>
  );
}
