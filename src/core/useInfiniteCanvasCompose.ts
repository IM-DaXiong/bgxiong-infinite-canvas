import { requiredValue } from "./requiredValue";
/**
 * useInfiniteCanvasCompose — IC 内核编排 hook（K7.4 壳层 SSOT）
 *
 * 聚合 K2–K6 hooks + listener runtime；InfiniteCanvas.tsx 仅负责 JSX 壳。
 */

import { useRef, useState, useEffect, useCallback, useMemo, type PointerEvent as ReactPointerEvent } from 'react';
import { DEFAULT_CANVAS_INTERACTION_POLICY, type InfiniteCanvasProps, type CanvasTileResizeMode } from '../types';
import { CANVAS_MIN_SCALE } from '../constants';
import { computeContentBounds as computeContentBoundsCore } from './computeContentBounds';
import { useCanvasLayeredDragWindowing } from './useCanvasLayeredDragWindowing';
import { useCanvasMountLayerPerfLog } from './useCanvasMountLayerPerfLog';
import { useCanvasCullEmptyWarn } from './useCanvasCullEmptyWarn';
import {
  createCanvasViewportStore,
  syncControlledViewportToStore,
  type CanvasViewportStore,
} from './canvasViewportStore';
import { useCanvasPanZoom } from '../hooks/useCanvasPanZoom';
import { useWindowedNodes } from '../hooks/useWindowedNodes';
import { useCanvasSpatialModel } from './useCanvasSpatialModel';
import { useCanvasDragSessionRefs } from './useCanvasDragSessionRefs';
import { useCanvasSelection } from '../interaction/useCanvasSelection';
import { useCanvasDoubleClick } from '../interaction/useCanvasDoubleClick';
import { useCanvasNodeResize } from '../interaction/useCanvasNodeResize';
import { useCanvasTileResetSize } from '../interaction/useCanvasTileResetSize';
import { useCanvasNodeDrag } from '../interaction/useCanvasNodeDrag';
import { useCanvasNodeMount } from '../render/useCanvasNodeMount';
import { useInfiniteCanvasHostSize } from './useInfiniteCanvasHostSize';
import { useBindCanvasInteractionApi } from './useBindCanvasInteractionApi';
import { useCanvasViewportCommands } from './useCanvasViewportCommands';
import { bindCanvasRootListeners } from '../listeners/canvasRootListenerBinder';
import type { ContentBounds, MarqueePointerState, MarqueeRect } from './types';
import type { InfiniteCanvasViewportProps } from '../render/InfiniteCanvasViewport';
import { abortCanvasPointerSession } from './canvasPointerSessionAbort';
import { useCanvasPromotedEdgeIds } from './useCanvasPromotedEdgeIds';
import { EMPTY_SUBMIT_BADGE_EDGE_IDS } from '../render/edgeLayerShared';
import { screenToWorld } from '../utils/canvasMath';

export function useInfiniteCanvasCompose<T>(props: InfiniteCanvasProps<T>) {
  const {
    nodes,
    edges = [],
    promotedEdgeIds,
    viewport: controlledViewport,
    initialViewport,
    viewportScopeKey,
    viewportHydrateKey,
    onViewportChange,
    onNodePositionCommit,
    onAllNodePositionsCommit,
    onNodeResizeCommit,
    resolveTileResetSize,
    onNodeDragPrepare,
    resolveDragCompanionIds,
    onDragStateChange,
    onNodeDragScreenMove,
    exportDragPinNodeIdRef,
    onNodeDragLeaveHost,
    onSelectionChange,
    initialSelectedIds,
    selectionMirrorRef,
    selectionClearNonce = 0,
    canvasInteractionRef,
    clickSelectMode = "default",
    renderNode,
    renderPlaceholder,
    resolveNodeSilhouetteVm,
    detailLodEnabled,
    detailLodFrozen,
    onSilhouetteNodeContextMenu,
    renderEdge,
    useViewportEdgeStrokeWidths,
    edgePortGeometryKey,
    submitBadgeEdgeIds,
    submitBadgeContentKey,
    disabled = false,
    interactionPolicy: interactionPolicyProp,
    minScale = CANVAS_MIN_SCALE,
    maxScale = 5.0,
    resizeLockAspectRatio = true,
    cullBuffer = 200,
    pinnedNodeIds,
    dynamicCullBuffer = true,
    onBlankContextMenu,
    onBlankClick,
    onNodeDoubleClick,
    initialNodeDragStackAt,
    onNodeDragStackAtCommit,
  } = props;

  const rootRef = useRef<HTMLDivElement>(null);
  const historyGestureRef = useRef(props.onHistoryGesture);
  historyGestureRef.current = props.onHistoryGesture;
  const cancelHistoryGestureRef = useRef<() => boolean>(() => false);
  const emitHistoryGesture = useCallback((event: import("../types").CanvasHistoryGesture) => historyGestureRef.current?.({...event, ...(event.phase === "start" ? {cancel: () => cancelHistoryGestureRef.current()} : {})}), []);
  const prepareNodeDrag = useCallback((nodeId: string) => {
    emitHistoryGesture({ kind: "node", phase: "start", nodeId });
    onNodeDragPrepare?.(nodeId);
  }, [onNodeDragPrepare, emitHistoryGesture]);
  const changeNodeDragState = useCallback((dragging: boolean, nodeId?: string) => {
    if (nodeId === undefined) onDragStateChange?.(dragging);
    else onDragStateChange?.(dragging, nodeId);
    if (!dragging) emitHistoryGesture({ kind: "node", phase: "end" });
  }, [onDragStateChange, emitHistoryGesture]);
  const interactionPolicy = interactionPolicyProp ?? DEFAULT_CANVAS_INTERACTION_POLICY;
  const interactionPolicyRef = useRef(interactionPolicy);
  interactionPolicyRef.current = interactionPolicy;
  const { hostSize, hostRectRef } = useInfiniteCanvasHostSize(rootRef);

  const defaultVp = useMemo(() => ({ panX: 20, panY: 20, scale: 1 }), []);
  const scopeKey = viewportScopeKey ?? viewportHydrateKey;
  const storeSeedViewport = initialViewport ?? controlledViewport ?? defaultVp;

  const viewportStoreRef = useRef<CanvasViewportStore | null>(null);
  if (viewportStoreRef.current == null) {
    viewportStoreRef.current = createCanvasViewportStore(storeSeedViewport);
  }
  const viewportStore = viewportStoreRef.current;

  const prevControlledVpRef = useRef<{
    panX: number;
    panY: number;
    scale: number;
  } | null>(null);
  if (scopeKey == null && controlledViewport != null) {
    const prev = prevControlledVpRef.current;
    const controlledChanged =
      prev == null
      || prev.panX !== controlledViewport.panX
      || prev.panY !== controlledViewport.panY
      || prev.scale !== controlledViewport.scale;
    if (controlledChanged) {
      syncControlledViewportToStore(viewportStore, controlledViewport, scopeKey);
      prevControlledVpRef.current = {
        panX: controlledViewport.panX,
        panY: controlledViewport.panY,
        scale: controlledViewport.scale,
      };
    }
  }

  const {
    viewport,
    zoomAt,
    panTo,
    applyPanDeltaThenZoomAt,
    flushNotify,
    reset,
    panRef,
    scaleRef,
  } = useCanvasPanZoom({
    store: viewportStore,
    minScale,
    maxScale,
    onChange: onViewportChange,
  });

  const computeContentBounds = useCallback(
    (
      baseNodes: Array<{ id: string; x: number; y: number; width: number; height: number }>,
      overridePositions: Record<string, { x: number; y: number }> | null,
    ) => computeContentBoundsCore(baseNodes, overridePositions),
    [],
  );

  const sessionRefs = useCanvasDragSessionRefs();
  const {
    dragStateRef,
    frozenPositionsRef,
    frozenContentBoundsRef,
    postCommitFreezeRef,
    rafRef,
    pendingDeltaRef,
    dragCommitHandledRef,
    nodeDragSessionCleanupRef,
    dragLogSeqRef,
    activeDragLogRef,
  } = sessionRefs;

  const touchPinchPendingRef = useRef<{ panDx: number; panDy: number; anchorX: number; anchorY: number; zoomFactor: number } | null>(null);
  const touchPinchRafRef = useRef<number | null>(null);
  const touchPinchStateRef = useRef<{
    active: boolean;
    lastDistance: number;
    lastMidpoint: { x: number; y: number };
  } | null>(null);

  const positionMap = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    for (const n of nodes) m.set(n.id, { x: n.x, y: n.y });
    return m;
  }, [nodes]);
  const lastMarqueeRectRef = useRef<MarqueeRect | null>(null);
  const {
    boxSelectedNodeIds,
    boxSelectedNodeIdsRef,
    applyBoxSelection,
    emitSelectionChange,
    flushPendingClickSelection,
    clearPendingClick,
    clickTimerRef,
    clickIntentRef,
  } = useCanvasSelection({
    initialSelectedIds,
    selectionClearNonce,
    selectionMirrorRef,
    clickSelectMode,
    onSelectionChange,
    lastMarqueeRectRef,
  });

  const [marqueeRectState, setMarqueeRectState] = useState<MarqueeRect | null>(null);
  const marqueeGestureActiveRef = useRef(false);
  const [isMarqueeActive, setIsMarqueeActive] = useState(false);
  const [isMiddlePanning, setIsMiddlePanning] = useState(false);
  const [nodeLastDraggedAt, setNodeLastDraggedAt] = useState<Record<string, number>>(initialNodeDragStackAt ?? {});
  const nodeLastDraggedAtRef = useRef<Record<string, number>>(initialNodeDragStackAt ?? {});

  useEffect(() => {
    nodeLastDraggedAtRef.current = nodeLastDraggedAt;
  }, [nodeLastDraggedAt]);

  useEffect(() => {
    if (!initialNodeDragStackAt || Object.keys(initialNodeDragStackAt).length === 0) return;
    setNodeLastDraggedAt((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [id, t] of Object.entries(initialNodeDragStackAt)) {
        if (typeof t !== "number" || !Number.isFinite(t)) continue;
        if ((next[id] ?? 0) < t) {
          next[id] = t;
          changed = true;
        }
      }
      if (changed) nodeLastDraggedAtRef.current = next;
      return changed ? next : prev;
    });
  }, [initialNodeDragStackAt]);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const positionMapRef = useRef(positionMap);
  positionMapRef.current = positionMap;
  const contentBoundsRef = useRef<ContentBounds>({ minX: 0, minY: 0, maxX: 100, maxY: 100 });
  /** 与 InfiniteCanvasViewport 世界层 left/top 同源；wheel/pinch 锚点缩放须与此一致 */
  const renderContentBoundsRef = useRef<ContentBounds>({ minX: 0, minY: 0, maxX: 100, maxY: 100 });

  const onAllNodePositionsCommitRef = useRef(onAllNodePositionsCommit);
  onAllNodePositionsCommitRef.current = onAllNodePositionsCommit;
  const onNodePositionCommitRef = useRef(onNodePositionCommit);
  onNodePositionCommitRef.current = onNodePositionCommit;
  const onNodeDragStackAtCommitRef = useRef(onNodeDragStackAtCommit);
  onNodeDragStackAtCommitRef.current = onNodeDragStackAtCommit;
  const onNodeDragPrepareRef = useRef(prepareNodeDrag);
  onNodeDragPrepareRef.current = prepareNodeDrag;
  const onDragStateChangeRef = useRef(changeNodeDragState);
  onDragStateChangeRef.current = changeNodeDragState;
  const onNodeDragScreenMoveRef = useRef(onNodeDragScreenMove);
  onNodeDragScreenMoveRef.current = onNodeDragScreenMove;
  const onNodeDragLeaveHostRef = useRef(onNodeDragLeaveHost);
  onNodeDragLeaveHostRef.current = onNodeDragLeaveHost;
  const onBlankContextMenuRef = useRef(onBlankContextMenu);
  onBlankContextMenuRef.current = onBlankContextMenu;
  const onNodeDoubleClickRef = useRef(onNodeDoubleClick);
  onNodeDoubleClickRef.current = onNodeDoubleClick;

  const {
    tryManualNodeDoubleClick,
    dispatchNodeDoubleClick,
    lastNodeClickRef,
    lastDblDispatchRef,
  } = useCanvasDoubleClick({ onNodeDoubleClick, clearPendingClick, clickIntentRef });

  const abortNodeDragForResizeRef = useRef<(reason: string) => void>(() => {});

  const resize = useCanvasNodeResize({
    nodes,
    scaleRef,
    resizeLockAspectRatio,
    onNodeResizeCommit,
    onHistoryGesture: emitHistoryGesture,
    abortNodeDragForResizeRef,
  });
  const isResizeBlockingDrag = resize.isResizeBlockingDrag;
  const clearResizeGesture = resize.clearResizeGesture;
  const finishResizeGestureRef = useRef(resize.finishResizeGesture);
  finishResizeGestureRef.current = resize.finishResizeGesture;
  const { resizeNodeId, resizeDimensions, edgeNodeSnapshotMap } = resize;

  const tileReset = useCanvasTileResetSize({
    nodes,
    resolveTileResetSize,
    onNodeResizeCommit,
    isResizeBlockingDrag,
  });

  const startResize = useCallback(
    (nodeId: string, e: ReactPointerEvent, mode?: CanvasTileResizeMode) => {
      tileReset.cancelTileResetSize("resize_start");
      resize.startResize(nodeId, e, mode);
    },
    [resize, tileReset],
  );

  const drag = useCanvasNodeDrag({
    nodes,
    scaleRef,
    panRef,
    positionMap,
    positionMapRef,
    nodesRef,
    contentBoundsRef,
    selectedIdsRef: boxSelectedNodeIdsRef,
    interactionPolicyRef,
    exportDragPinNodeIdRef,
    onNodePositionCommit,
    onAllNodePositionsCommit,
    onNodeDragPrepare: prepareNodeDrag,
    resolveDragCompanionIds,
    onDragStateChange: changeNodeDragState,
    onNodeDragScreenMove,
    sessionRefs,
    hostRectRef,
    computeContentBounds,
    isResizeBlockingDrag,
    clickIntentRef,
    applyBoxSelection,
    boxSelectedNodeIdsRef,
    nodeLastDraggedAtRef,
    setNodeLastDraggedAt,
    onNodeDragStackAtCommitRef,
    tryManualNodeDoubleClick,
    clearPendingClick,
    clickSelectMode,
    clickTimerRef,
    abortNodeDragForResizeRef,
  });

  const {
    dragPositions,
    draggingId,
    dragSessionActive,
    dragPositionsRef,
    dragSessionActiveRef,
    setDragPositions,
    setDraggingId,
    setDragSessionActive,
    commitDrag,
    handleNodeMouseDown,
    processNodeDragPointerMove,
    finishNodeDragFromEvent,
    flushDragFrame,
    logDrag,
  } = drag;

  const {
    nodesForSpatial,
    contentBounds,
    renderContentBounds,
    isNodeDragActive,
    isPostCommitFrozen,
  } = useCanvasSpatialModel({
    nodes,
    dragPositions,
    draggingId,
    dragSessionActive,
    dragStateRef,
    frozenPositionsRef,
    frozenContentBoundsRef,
    postCommitFreezeRef,
    scaleRef,
    panRef,
    panTo,
    setDragPositions,
  });
  contentBoundsRef.current = contentBounds;
  renderContentBoundsRef.current = renderContentBounds;

  const panStateRef = useRef<{ startX: number; startY: number; originPanX: number; originPanY: number } | null>(null);
  const marqueeStateRef = useRef<MarqueePointerState | null>(null);

  const { visibleNodes, visibleIds, spatialIndex, liveNodeById } = useWindowedNodes(
    nodesForSpatial,
    viewport,
    hostSize,
    cullBuffer,
    {
      dynamicBuffer: dynamicCullBuffer,
      worldLayerOriginX: renderContentBounds.minX,
      worldLayerOriginY: renderContentBounds.minY,
    },
  );

  const hostSizeReady = hostSize.width > 0 && hostSize.height > 0;

  const {
    bypassWindowing,
    layeredDragMount,
    dragParticipantIds,
    layeredDragForceMountIds,
    visibleIdsEffective,
    visibleNodesArray,
  } = useCanvasLayeredDragWindowing({
    pinnedNodeIds,
    hostSizeReady,
    dragSessionActive,
    draggingId,
    dragPositions,
    dragStateRef,
    nodesForSpatial,
    visibleNodes,
    visibleIds,
    frozenPositions: frozenPositionsRef.current,
    queryNeighborIds: spatialIndex.queryIds,
    liveNodeById,
  });

  useCanvasCullEmptyWarn({
    scopeKey,
    bypassWindowing,
    spatialCount: nodesForSpatial.length,
    windowedCount: visibleNodes.length,
    viewport,
    hostWidth: hostSize.width,
    hostHeight: hostSize.height,
    renderContentBounds,
    cullBuffer,
  });

  const { nodesWithPlaceholder } = useCanvasNodeMount({
    nodes,
    visibleNodesArray,
    bypassWindowingForDrag: bypassWindowing,
    layeredDragMount,
    forceFullMountIds: layeredDragForceMountIds,
  });

  useCanvasMountLayerPerfLog({
    layeredDragMount,
    nodesWithPlaceholder,
    spatialCount: nodesForSpatial.length,
    windowedCount: visibleNodes.length,
    forceMountCount: layeredDragForceMountIds.size,
    participantCount: dragParticipantIds.size,
  });

  const worldLayerRef = useRef<HTMLDivElement>(null);
  const { applyViewportImperative, zoomTo100, fitAllNodes } = useCanvasViewportCommands({
    rootRef,
    worldLayerRef,
    renderContentBoundsRef,
    viewportStore,
    nodes: nodesForSpatial,
    scopeKey,
    minScale,
    maxScale,
  });

  const cancelActiveGesture = useCallback(() => {
    if (!dragStateRef.current && !panStateRef.current && !isResizeBlockingDrag()) return false;
    const pan = panStateRef.current;
    if (pan) {
      emitHistoryGesture({ kind: "pan", phase: "cancel" });
      viewportStore.mutate({ panX: pan.originPanX, panY: pan.originPanY, scale: scaleRef.current }, "immediate", { source: "system", kind: "correction" });
    }
    abortCanvasPointerSession({ reason: "history-cancel", activeDragLogRef, logDrag, nodeDragSessionCleanupRef, dragStateRef,
      rafRef, pendingDeltaRef, setDragSessionActive, setDraggingId, setDragPositions, onDragStateChangeRef, panStateRef,
      marqueeStateRef, setMarqueeRectState, setIsMarqueeActive, setIsMiddlePanning, clearPendingClick,
      frozenPositionsRef, frozenContentBoundsRef, finishResizeGestureRef });
    return true;
  }, [emitHistoryGesture, dragStateRef, isResizeBlockingDrag, activeDragLogRef, logDrag, nodeDragSessionCleanupRef, rafRef, pendingDeltaRef, setDragSessionActive, setDraggingId, setDragPositions, clearPendingClick, frozenPositionsRef, frozenContentBoundsRef, viewportStore, scaleRef]);

  cancelHistoryGestureRef.current = cancelActiveGesture;

  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const host = rootRef.current;
    if (!host) return null;
    const bounds = renderContentBoundsRef.current;
    return screenToWorld(clientX, clientY, host.getBoundingClientRect(), host.clientLeft, host.clientTop, viewportStore.getSnapshot(), { x: bounds.minX, y: bounds.minY });
  }, [rootRef, renderContentBoundsRef, viewportStore]);

  useBindCanvasInteractionApi({
    canvasInteractionRef,
    onInteractionApiReady: props.onInteractionApiReady,
    clientToWorld,
    flushPendingClickSelection,
    selectedIdsRef: boxSelectedNodeIdsRef,
    applyBoxSelection,
    applyViewport: applyViewportImperative,
    requestTileResetSize: tileReset.requestTileResetSize,
    zoomTo100,
    cancelActiveGesture,
  });

  const onBlankClickRef = useRef(onBlankClick);
  onBlankClickRef.current = onBlankClick;

  const listenerRuntimeRef = useRef<import('../listeners/canvasRootListenerBinder').CanvasRootListenerRuntime | null>(null);
  listenerRuntimeRef.current = {
    onHistoryGesture: emitHistoryGesture,
    disabled,
    clickSelectMode,
    interactionPolicyRef,
    hostRectRef,
    nodesRef,
    contentBoundsRef,
    renderContentBoundsRef,
    positionMapRef,
    panRef,
    scaleRef,
    panStateRef,
    marqueeStateRef,
    marqueeGestureActiveRef,
    lastMarqueeRectRef,
    dragStateRef,
    dragCommitHandledRef,
    dragPositionsRef,
    dragSessionActiveRef,
    postCommitFreezeRef,
    frozenPositionsRef,
    frozenContentBoundsRef,
    rafRef,
    pendingDeltaRef,
    activeDragLogRef,
    boxSelectedNodeIdsRef,
    clickIntentRef,
    clickTimerRef,
    onBlankContextMenuRef,
    onBlankClickRef,
    onNodeDoubleClickRef,
    onDragStateChangeRef,
    onNodeDragScreenMoveRef,
    exportDragPinNodeIdRef,
    panTo,
    zoomAt,
    flushNotify,
    applyPanDeltaThenZoomAt,
    computeContentBounds,
    isResizeBlockingDrag,
    clearPendingClick,
    clearResizeGesture,
    finishResizeGestureRef,
    applyBoxSelection,
    emitSelectionChange,
    tryManualNodeDoubleClick,
    dispatchNodeDoubleClick,
    commitDrag,
    flushDragFrame,
    logDrag,
    setDragSessionActive,
    setDraggingId,
    setDragPositions,
    setMarqueeRectState,
    setIsMarqueeActive,
    setIsMiddlePanning,
    abortNodeDragForResizeRef,
    onNodeDragLeaveHostRef,
    nodeDragSessionCleanupRef,
    touchPinchPendingRef,
    touchPinchRafRef,
    touchPinchStateRef,
    lastNodeClickRef,
    lastDblDispatchRef,
    dragLogSeqRef,
    onNodeDragPrepareRef,
    handleNodeMouseDown,
    processNodeDragPointerMove,
    finishNodeDragFromEvent,
  };

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    return bindCanvasRootListeners(el, () => requiredValue(listenerRuntimeRef.current));
  }, [disabled]);

  useEffect(() => {
    const cancel = () => { cancelActiveGesture(); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || (event.target instanceof Element && event.target.closest('input,textarea,[contenteditable="true"]'))) return;
      if (cancelActiveGesture()) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape, true);
    return () => { window.removeEventListener("pointercancel", cancel); window.removeEventListener("keydown", escape, true); };
  }, [cancelActiveGesture]);

  useEffect(() => {
    const onBlur = () => {
      cancelActiveGesture();
      abortCanvasPointerSession({
        reason: 'blur',
        activeDragLogRef,
        logDrag,
        nodeDragSessionCleanupRef,
        dragStateRef,
        rafRef,
        pendingDeltaRef,
        setDragSessionActive,
        setDraggingId,
        setDragPositions,
        onDragStateChangeRef,
        panStateRef,
        marqueeStateRef,
        setMarqueeRectState,
        setIsMarqueeActive,
        setIsMiddlePanning,
        clearPendingClick,
        frozenPositionsRef,
        frozenContentBoundsRef,
        finishResizeGestureRef,
      });
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [logDrag, clearPendingClick, setDragSessionActive, setDraggingId, setDragPositions, setMarqueeRectState, setIsMarqueeActive, setIsMiddlePanning, cancelActiveGesture, activeDragLogRef, nodeDragSessionCleanupRef, dragStateRef, rafRef, pendingDeltaRef, frozenPositionsRef, frozenContentBoundsRef]);

  const cw = renderContentBounds.maxX - renderContentBounds.minX;
  const ch = renderContentBounds.maxY - renderContentBounds.minY;

  const effectivePromotedEdgeIds = useCanvasPromotedEdgeIds(edges, boxSelectedNodeIds, promotedEdgeIds);

  const viewportProps: InfiniteCanvasViewportProps<T> = {
    viewport,
    worldLayerRef,
    worldLayerScaleContext: props.worldLayerScaleContext,
    renderContentBounds,
    hostWidth: hostSize.width,
    hostHeight: hostSize.height,
    hostSizeReady,
    cw,
    ch,
    showGrid: props.showGrid ?? false,
    gridSize: props.gridSize ?? 24,
    dotPattern: props.dotPattern ?? true,
    edges,
    visibleIdsEffective,
    dragPositions,
    isPostCommitFrozen,
    isNodeDragActive,
    postCommitFreezePositions: isPostCommitFrozen ? postCommitFreezeRef.current?.positions ?? null : null,
    frozenPositions: frozenPositionsRef.current,
    positionMap,
    edgeNodeSnapshotMap,
    renderEdge,
    useViewportEdgeStrokeWidths,
    edgePortGeometryKey,
    promotedEdgeIds: effectivePromotedEdgeIds,
    submitBadgeEdgeIds: submitBadgeEdgeIds ?? EMPTY_SUBMIT_BADGE_EDGE_IDS,
    submitBadgeContentKey,
    nodesWithPlaceholder,
    renderNode,
    renderPlaceholder,
    resolveNodeSilhouetteVm,
    detailLodEnabled,
    detailLodFrozen,
    onSilhouetteNodeContextMenu,
    boxSelectedNodeIds,
    draggingId,
    isMarqueeActive,
    nodeRendererUsesMarqueeState: props.nodeRendererUsesMarqueeState,
    isMiddlePanning,
    nodeLastDraggedAt,
    startResize,
    resizeNodeId,
    resizeDimensions,
    resetSizeNodeId: tileReset.resetSizeNodeId,
    resetSizeDimensions: tileReset.resetSizeDimensions,
    marqueeRectState,
  };

  return {
    rootRef,
    viewport,
    contentBoundsRef,
    renderContentBoundsRef,
    zoomAt,
    zoomTo100,
    reset,
    fitAllNodes,
    resizeDimensions,
    isMiddlePanning,
    isMarqueeActive,
    isResizeBlockingDrag,
    disabled,
    viewportProps,
  };
}
