/**
 * useCanvasNodeDrag — IC 节点拖拽 hook（K4）
 *
 * 职责：
 * - dragStateRef 全套 · rafRef · pendingDeltaRef
 * - applyNodeDragDeltaSync · finishNodeDragFromEvent · capture 会话
 * - onNodeDragPrepare · onDragStateChange · onNodeDragScreenMove
 * - exportDragPinNodeIdRef · multi-drag · commitDrag / onAllNodePositionsCommit
 * - nodeDragSessionCleanupRef · abortNodeDragForResize 注入点
 *
 * §0.8: 壳层持有 Session Refs；本 hook 写入同一组 refs。
 * §0.9: 返回 handlers 袋供 K6 binder 使用。
 */

import { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { flushSync } from 'react-dom';
import type { CanvasNode, WorldPosition } from '../types';
import type { ContentBounds, DragState } from '../core/types';
import { DRAG_START_THRESHOLD_PX } from '../constants';
import { type DragLogContext } from './canvasDragLog';
import { log } from '../core/diagnostics';
import type { CanvasRootDragHandlers } from '../listeners/canvasRootListenerTypes';
import { finishCanvasNodeDragFromEvent } from './canvasNodeDragFinishEvent';
import { beginCanvasNodeDragMouseDown } from './canvasNodeDragMouseDown';
import type { CanvasDragSessionRefs } from '../core/useCanvasDragSessionRefs';

export interface UseCanvasNodeDragParams<T> {
  nodes: CanvasNode<T>[];
  scaleRef: React.RefObject<number>;
  panRef: React.RefObject<{ x: number; y: number }>;
  positionMap: Map<string, WorldPosition>;
  positionMapRef: React.RefObject<Map<string, WorldPosition>>;
  nodesRef: React.RefObject<CanvasNode<T>[]>;
  contentBoundsRef: React.RefObject<ContentBounds>;
  selectedIdsRef: React.RefObject<Set<string>>;
  interactionPolicyRef: React.RefObject<{ allowNodeDrag: boolean }>;
  exportDragPinNodeIdRef?: React.MutableRefObject<string | null>;
  onNodePositionCommit?: (nodeId: string, x: number, y: number) => void;
  onAllNodePositionsCommit?: (positions: Record<string, WorldPosition>) => void;
  onNodeDragPrepare?: (activeNodeId: string) => void;
  resolveDragCompanionIds?: (primaryNodeId: string) => readonly string[] | null | undefined;
  onDragStateChange?: (isDragging: boolean, activeNodeId?: string) => void;
  onNodeDragScreenMove?: (payload: {
    clientX: number;
    clientY: number;
    nodeId: string;
    isMulti: boolean;
    nodeScreenCenterX?: number;
    nodeScreenCenterY?: number;
    phase?: 'move' | 'release';
  }) => void;
  sessionRefs: CanvasDragSessionRefs;
  hostRectRef: React.RefObject<DOMRect | null>;
  computeContentBounds: (nodes: Array<{ id: string; x: number; y: number; width: number; height: number }>, override: Record<string, WorldPosition> | null) => ContentBounds;
  isResizeBlockingDrag: () => boolean;
  clickIntentRef: React.MutableRefObject<{ nodeId: string; ctrlKey: boolean; metaKey: boolean; wasSelected: boolean } | null>;
  applyBoxSelection: (updater: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  boxSelectedNodeIdsRef: React.RefObject<Set<string>>;
  nodeLastDraggedAtRef: React.MutableRefObject<Record<string, number>>;
  setNodeLastDraggedAt: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  onNodeDragStackAtCommitRef: React.RefObject<((stackAt: Record<string, number>) => void) | undefined>;
  tryManualNodeDoubleClick: (nodeId: string, target?: EventTarget | null) => boolean;
  clearPendingClick: (reason?: string) => void;
  clickSelectMode: "default" | "toggle-single" | "toggle-multi" | "select-add";
  clickTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  abortNodeDragForResizeRef: React.MutableRefObject<(reason: string) => void>;
}

export interface UseCanvasNodeDragResult {
  dragPositions: Record<string, WorldPosition>;
  draggingId: string | null;
  dragSessionActive: boolean;
  dragStateRef: React.MutableRefObject<DragState | null>;
  dragPositionsRef: React.RefObject<Record<string, WorldPosition>>;
  dragSessionActiveRef: React.RefObject<boolean>;
  dragCommitHandledRef: React.MutableRefObject<boolean>;
  nodeDragSessionCleanupRef: React.MutableRefObject<(() => void) | null>;
  abortNodeDragForResizeRef: React.MutableRefObject<(reason: string) => void>;
  activeDragLogRef: React.MutableRefObject<DragLogContext | null>;
  setDragPositions: React.Dispatch<React.SetStateAction<Record<string, WorldPosition>>>;
  setDraggingId: React.Dispatch<React.SetStateAction<string | null>>;
  setDragSessionActive: React.Dispatch<React.SetStateAction<boolean>>;
  commitDrag: (positions: Record<string, WorldPosition>) => void;
  handleNodeMouseDown: (e: MouseEvent, nodeEl: HTMLElement, nodeId: string) => void;
  processNodeDragPointerMove: (clientX: number, clientY: number) => void;
  finishNodeDragFromEvent: (ev: MouseEvent) => void;
  flushDragFrame: () => void;
  logDrag: (event: string, data: Record<string, unknown>) => void;
  rafRef: React.MutableRefObject<number | null>;
  pendingDeltaRef: React.MutableRefObject<{ dx: number; dy: number } | null>;
  dragLogSeqRef: React.MutableRefObject<number>;
  handlers: CanvasRootDragHandlers;
}

export function useCanvasNodeDrag<T>(params: UseCanvasNodeDragParams<T>): UseCanvasNodeDragResult {
  const {
    nodes,
    scaleRef,
    panRef,
    positionMapRef,
    nodesRef,
    contentBoundsRef,
    interactionPolicyRef,
    exportDragPinNodeIdRef,
    onNodePositionCommit,
    onAllNodePositionsCommit,
    onNodeDragPrepare,
    resolveDragCompanionIds,
    onDragStateChange,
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
  } = params;

  const {
    dragStateRef,
    frozenPositionsRef,
    frozenContentBoundsRef,
    rafRef,
    pendingDeltaRef,
    dragCommitHandledRef,
    postCommitFreezeRef,
    nodeDragSessionCleanupRef,
    dragLogSeqRef,
    activeDragLogRef,
  } = sessionRefs;

  const [dragPositions, setDragPositions] = useState<Record<string, WorldPosition>>({});
  const dragPositionsRef = useRef(dragPositions);
  dragPositionsRef.current = dragPositions;
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragSessionActive, setDragSessionActive] = useState(false);
  const dragSessionActiveRef = useRef(false);
  dragSessionActiveRef.current = dragSessionActive;

  // Callback refs
  const onAllNodePositionsCommitRef = useRef(onAllNodePositionsCommit);
  onAllNodePositionsCommitRef.current = onAllNodePositionsCommit;
  const onNodePositionCommitRef = useRef(onNodePositionCommit);
  onNodePositionCommitRef.current = onNodePositionCommit;
  const onNodeDragPrepareRef = useRef(onNodeDragPrepare);
  onNodeDragPrepareRef.current = onNodeDragPrepare;
  const resolveDragCompanionIdsRef = useRef(resolveDragCompanionIds);
  resolveDragCompanionIdsRef.current = resolveDragCompanionIds;
  const onDragStateChangeRef = useRef(onDragStateChange);
  onDragStateChangeRef.current = onDragStateChange;
  const onNodeDragScreenMoveRef = useRef(onNodeDragScreenMove);
  onNodeDragScreenMoveRef.current = onNodeDragScreenMove;

  // ===== commitDrag =====
  const commitDrag = useCallback((positions: Record<string, WorldPosition>) => {
    const now = Date.now();
    const nextStack = { ...nodeLastDraggedAtRef.current };
    const ids = Object.keys(positions);
    for (let i = 0; i < ids.length; i++) {
      if (positions[ids[i]]) {
        nextStack[ids[i]] = now + i * 1e-3;
      }
    }
    nodeLastDraggedAtRef.current = nextStack;
    setNodeLastDraggedAt(nextStack);
    onNodeDragStackAtCommitRef.current?.(nextStack);

    if (onAllNodePositionsCommitRef.current) {
      const merged: Record<string, WorldPosition> = {};
      for (const n of nodesRef.current) {
        const fin = positions[n.id];
        if (fin) {
          merged[n.id] = { x: fin.x, y: fin.y };
        } else {
          // Frozen coordinates stabilize paint only. An unrelated node may have
          // received a newer saved position during this gesture.
          const live = positionMapRef.current.get(n.id);
          if (live) merged[n.id] = { x: live.x, y: live.y };
        }
      }
      for (const [id, fin] of Object.entries(positions)) {
        if (fin && merged[id] == null) merged[id] = { x: fin.x, y: fin.y };
      }
      onAllNodePositionsCommitRef.current(merged);
      return;
    }
    for (const [nid, pos] of Object.entries(positions)) {
      if (pos) {
        onNodePositionCommitRef.current?.(nid, pos.x, pos.y);
      }
    }
  }, [nodeLastDraggedAtRef, setNodeLastDraggedAt, onNodeDragStackAtCommitRef, nodesRef, positionMapRef]);

  // ===== resolveNodeDragCommitPositions =====
  const resolveNodeDragCommitPositions = useCallback((
    d: DragState,
    dx: number,
    dy: number,
  ): Record<string, WorldPosition> => {
    const pinId = exportDragPinNodeIdRef?.current;
    if (!d.isMulti && pinId && pinId === d.nodeId) {
      return { [d.nodeId]: { x: d.originPos.x, y: d.originPos.y } };
    }
    if (d.isMulti) {
      const out: Record<string, WorldPosition> = {};
      for (const [sid, origPos] of Object.entries(d.originMultiPositions)) {
        out[sid] = { x: origPos.x + dx, y: origPos.y + dy };
      }
      return out;
    }
    return { [d.nodeId]: { x: d.originPos.x + dx, y: d.originPos.y + dy } };
  }, [exportDragPinNodeIdRef]);

  // ===== nodeScreenCenterFromDrag =====
  const nodeScreenCenterFromDrag = useCallback((nodeId: string, pointerClientX: number, pointerClientY: number) => {
    const hostR = hostRectRef.current;
    if (!hostR) return null;
    const bounds = frozenContentBoundsRef.current ?? contentBoundsRef.current;
    const scale = scaleRef.current > 0 ? scaleRef.current : 1;
    const panX = panRef.current.x;
    const panY = panRef.current.y;
    const n = nodesRef.current.find((item) => item.id === nodeId);
    const d = dragStateRef.current;
    if (!n || !d || d.nodeId !== nodeId) return null;
    const worldDx = (pointerClientX - d.startX) / scale;
    const worldDy = (pointerClientY - d.startY) / scale;
    const cx = d.originPos.x + n.width / 2 + worldDx;
    const cy = d.originPos.y + n.height / 2 + worldDy;
    return {
      x: hostR.left + bounds.minX + panX + (cx - bounds.minX) * scale,
      y: hostR.top + bounds.minY + panY + (cy - bounds.minY) * scale,
    };
  }, [hostRectRef, frozenContentBoundsRef, contentBoundsRef, scaleRef, panRef, nodesRef]);

  const logDrag = useCallback((event: string, data: Record<string, unknown>) => {
    try {
      console.log("[InfiniteCanvasDrag]", event, data);
    } catch {
      /* ignore */
    }
  }, []);

  const teardownNodeDragSession = useCallback(() => {
    const fn = nodeDragSessionCleanupRef.current;
    nodeDragSessionCleanupRef.current = null;
    fn?.();
  }, []);

  const flushDragFrame = useCallback(() => {
    const delta = pendingDeltaRef.current;
    const d = dragStateRef.current;
    if (!delta || !d) { rafRef.current = null; return; }
    pendingDeltaRef.current = null;
    const pinId = exportDragPinNodeIdRef?.current;
    if (d.isMulti) {
      const next: Record<string, WorldPosition> = {};
      for (const [sid, origPos] of Object.entries(d.originMultiPositions)) {
        next[sid] = { x: origPos.x + delta.dx, y: origPos.y + delta.dy };
      }
      setDragPositions(next);
    } else if (pinId && pinId === d.nodeId) {
      setDragPositions({ [d.nodeId]: { x: d.originPos.x, y: d.originPos.y } });
    } else {
      setDragPositions({ [d.nodeId]: { x: d.originPos.x + delta.dx, y: d.originPos.y + delta.dy } });
    }
    rafRef.current = null;
  }, [exportDragPinNodeIdRef]);

  const applyNodeDragDeltaSync = useCallback((screenDx: number, screenDy: number) => {
    const d = dragStateRef.current;
    if (!d) return;
    const scale = scaleRef.current > 0 ? scaleRef.current : 1;
    const dx = screenDx / scale;
    const dy = screenDy / scale;
    const pinId = exportDragPinNodeIdRef?.current;
    const apply = () => {
      if (d.isMulti) {
        const next: Record<string, WorldPosition> = {};
        for (const [sid, origPos] of Object.entries(d.originMultiPositions)) {
          next[sid] = { x: origPos.x + dx, y: origPos.y + dy };
        }
        setDragPositions(next);
      } else if (pinId && pinId === d.nodeId) {
        setDragPositions({ [d.nodeId]: { x: d.originPos.x, y: d.originPos.y } });
      } else {
        setDragPositions({ [d.nodeId]: { x: d.originPos.x + dx, y: d.originPos.y + dy } });
      }
    };
    flushSync(apply);
    const logCtx = activeDragLogRef.current;
    if (logCtx && d.hasMoved) {
      const now = Date.now();
      if (now - logCtx.lastMoveLogAtMs >= 80) {
        logCtx.lastMoveLogAtMs = now;
        logDrag('drag_move', {
          seq: logCtx.seq,
          nodeId: d.nodeId,
          scale,
          worldDx: dx,
          worldDy: dy,
        });
        log('InfiniteCanvasDrag', 'drag paint', {
          seq: logCtx.seq,
          nodeId: d.nodeId,
          worldDx: dx,
          worldDy: dy,
          dragSessionActive: dragSessionActiveRef.current,
        });
      }
    }
  }, [exportDragPinNodeIdRef, logDrag]);

  const processNodeDragPointerMove = useCallback((clientX: number, clientY: number) => {
    if (isResizeBlockingDrag()) return;
    const d = dragStateRef.current;
    if (!d) return;
    d.lastPointer = { x: clientX, y: clientY };
    const screenDx = clientX - d.startX;
    const screenDy = clientY - d.startY;
    const screenDist = Math.sqrt(screenDx * screenDx + screenDy * screenDy);
    if (!d.hasMoved && screenDist >= DRAG_START_THRESHOLD_PX) {
      d.hasMoved = true;
      setDragSessionActive(true);
      onDragStateChangeRef.current?.(true, d.nodeId);
      setDraggingId(d.nodeId);
      const logCtx = activeDragLogRef.current;
      if (logCtx) {
        logDrag("drag_start", {
          seq: logCtx.seq,
          nodeId: d.nodeId,
          startClientX: d.startX,
          startClientY: d.startY,
          scale: scaleRef.current,
          panX: panRef.current.x,
          panY: panRef.current.y,
          frozenContentBounds: frozenContentBoundsRef.current,
        });
      }
    }
    if (d.hasMoved) {
      applyNodeDragDeltaSync(screenDx, screenDy);
      const center = d.isMulti ? null : nodeScreenCenterFromDrag(d.nodeId, clientX, clientY);
      onNodeDragScreenMoveRef.current?.({
        clientX,
        clientY,
        nodeId: d.nodeId,
        isMulti: d.isMulti,
        nodeScreenCenterX: center?.x,
        nodeScreenCenterY: center?.y,
      });
    }
  }, [
    isResizeBlockingDrag, applyNodeDragDeltaSync, nodeScreenCenterFromDrag, logDrag,
    scaleRef, panRef, frozenContentBoundsRef,
  ]);

  const finishNodeDragFromEvent = useCallback((ev: MouseEvent) => {
    finishCanvasNodeDragFromEvent({
      dragStateRef,
      rafRef,
      abortNodeDragForResizeRef,
      isResizeBlockingDrag,
      teardownNodeDragSession,
      setDragSessionActive,
      nodeScreenCenterFromDrag,
      onNodeDragScreenMoveRef,
      scaleRef,
      resolveNodeDragCommitPositions,
      exportDragPinNodeIdRef,
      frozenContentBoundsRef,
      contentBoundsRef,
      nodesRef,
      computeContentBounds,
      activeDragLogRef,
      logDrag,
      dragCommitHandledRef,
      postCommitFreezeRef,
      commitDrag,
      setDragPositions,
      setDraggingId,
      tryManualNodeDoubleClick,
      clearPendingClick,
      clickIntentRef,
      clickSelectMode,
      boxSelectedNodeIdsRef,
      applyBoxSelection,
      clickTimerRef,
      onDragStateChangeRef,
      pendingDeltaRef,
      frozenPositionsRef,
    }, ev);
  }, [
    isResizeBlockingDrag, abortNodeDragForResizeRef, teardownNodeDragSession,
    nodeScreenCenterFromDrag, resolveNodeDragCommitPositions, exportDragPinNodeIdRef,
    frozenContentBoundsRef, contentBoundsRef, computeContentBounds, nodesRef,
    commitDrag, tryManualNodeDoubleClick, clearPendingClick, clickIntentRef,
    clickSelectMode, boxSelectedNodeIdsRef, applyBoxSelection, clickTimerRef, logDrag,
  ]);

  const abortNodeDragForResize = useCallback((reason: string) => {
    const d = dragStateRef.current;
    if (!d) return;
    const wasDragging = d.hasMoved && dragSessionActiveRef.current;
    teardownNodeDragSession();
    dragStateRef.current = null;
    pendingDeltaRef.current = null;
    frozenPositionsRef.current.clear();
    frozenContentBoundsRef.current = null;
    setDragSessionActive(false);
    setDraggingId(null);
    setDragPositions({});
    if (wasDragging) {
      onDragStateChangeRef.current?.(false, d.nodeId);
    } else {
      onDragStateChangeRef.current?.(false);
    }
    activeDragLogRef.current = null;
    log('InfiniteCanvasResize', 'drag_aborted_for_resize', {
      reason,
      nodeId: d.nodeId,
      hadMoved: d.hasMoved,
    });
  }, [teardownNodeDragSession, frozenPositionsRef, frozenContentBoundsRef]);

  useEffect(() => {
    abortNodeDragForResizeRef.current = abortNodeDragForResize;
  }, [abortNodeDragForResize, abortNodeDragForResizeRef]);

  const handleNodeMouseDown = useCallback((e: MouseEvent, nodeEl: HTMLElement, nodeId: string) => {
    beginCanvasNodeDragMouseDown({
      interactionPolicyRef,
      clearPendingClick,
      positionMapRef,
      nodesRef,
      postCommitFreezeRef,
      dragPositionsRef,
      boxSelectedNodeIdsRef,
      clickIntentRef,
      dragStateRef,
      applyBoxSelection,
      dragLogSeqRef,
      activeDragLogRef,
      scaleRef,
      panRef,
      contentBoundsRef,
      frozenPositionsRef,
      frozenContentBoundsRef,
      nodeDragSessionCleanupRef,
      onNodeDragPrepareRef,
      resolveDragCompanionIdsRef,
    }, e, nodeEl, nodeId, processNodeDragPointerMove, finishNodeDragFromEvent);
  }, [
    interactionPolicyRef, clearPendingClick, positionMapRef, nodesRef, postCommitFreezeRef,
    frozenPositionsRef, boxSelectedNodeIdsRef, clickIntentRef, applyBoxSelection,
    scaleRef, panRef, contentBoundsRef,
    processNodeDragPointerMove, finishNodeDragFromEvent,
  ]);

  // ===== 拖拽结束后清理 dragPositions =====
  useEffect(() => {
    if (dragSessionActiveRef.current || dragStateRef.current !== null) return;
    if (Object.keys(dragPositions).length === 0) return;
    setDragPositions(prev => {
      const next: Record<string, WorldPosition> = {};
      let changed = false;
      for (const [id, pos] of Object.entries(prev)) {
        const fromNodes = positionMapRef.current.get(id);
        if (!fromNodes) {
          changed = true;
          continue;
        }
        if (Math.abs(fromNodes.x - pos.x) < 0.5 && Math.abs(fromNodes.y - pos.y) < 0.5) {
          changed = true;
          continue;
        }
        next[id] = pos;
      }
      return changed ? next : prev;
    });
  }, [dragPositions, nodes, positionMapRef]);

  const handlers = useMemo<CanvasRootDragHandlers>(() => ({
    onRootMouseDown: () => {},
    onRootMouseMove: () => {},
    onRootMouseUp: () => {},
    processNodeDragPointerMove,
    finishNodeDragFromEvent,
    abortNodeDragForResize,
  }), [processNodeDragPointerMove, finishNodeDragFromEvent, abortNodeDragForResize]);

  return {
    dragPositions,
    draggingId,
    dragSessionActive,
    dragStateRef,
    dragPositionsRef,
    dragSessionActiveRef,
    dragCommitHandledRef,
    nodeDragSessionCleanupRef,
    abortNodeDragForResizeRef,
    activeDragLogRef,
    setDragPositions,
    setDraggingId,
    setDragSessionActive,
    commitDrag,
    handleNodeMouseDown,
    processNodeDragPointerMove,
    finishNodeDragFromEvent,
    flushDragFrame,
    logDrag,
    rafRef,
    pendingDeltaRef,
    dragLogSeqRef,
    handlers,
  };
}
