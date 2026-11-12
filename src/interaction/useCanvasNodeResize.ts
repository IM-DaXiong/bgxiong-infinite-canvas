/**
 * useCanvasNodeResize — IC 节点缩放 hook（K5）
 *
 * 职责：
 * - resizePendingRef / resizeStateRef / resizeListenersCleanupRef
 * - startResize / finishResizeGesture / clearResizeGesture
 * - isResizeBlockingDrag（同步读 ref，§0.5 K5.3）
 * - edgeNodeSnapshotMap
 *
 * §0.5: isResizeBlockingDrag() 必须同步读 ref；禁止用 React state 作互斥门闩。
 */

import { useRef, useState, useCallback, useMemo } from 'react';
import type { CanvasNode, CanvasTileResizeMode, CanvasHistoryGesture } from '../types';
import {
  computePointerToCornerOffset,
  computeTileResizeDimensions,
  exceedsResizeActivationThreshold,
} from '../utils/canvasTileResizeGeometry';
import { CANVAS_TILE_RESIZE_ACTIVATION_THRESHOLD_PX } from '../constants';
import { log } from '../core/diagnostics';

export interface UseCanvasNodeResizeParams<T> {
  nodes: CanvasNode<T>[];
  scaleRef: React.RefObject<number>;
  resizeLockAspectRatio: boolean;
  onNodeResizeCommit?: (commit: { id: string; width: number; height: number }) => void;
  onHistoryGesture?: (event: CanvasHistoryGesture) => void;
  abortNodeDragForResizeRef: React.MutableRefObject<(reason: string) => void>;
}

export type CanvasResizeLiveDimensions = {
  width: number;
  height: number;
  pointerClientX: number;
  pointerClientY: number;
};

export interface UseCanvasNodeResizeResult<T> {
  resizeNodeId: string | null;
  resizeDimensions: CanvasResizeLiveDimensions | null;
  edgeNodeSnapshotMap: Map<string, CanvasNode<T>>;
  isResizeBlockingDrag: () => boolean;
  startResize: (nodeId: string, e: React.PointerEvent, mode?: CanvasTileResizeMode) => void;
  clearResizeGesture: () => void;
  finishResizeGesture: (options: { commit: boolean; reason: string }) => void;
}

/** K5.3 / K5.4：同步读 pending + state，禁止 React state 作互斥门闩。 */
export function isResizeSessionBlocking(
  pending: { nodeId: string; mode: string; pointerId: number } | null,
  state: { nodeId: string } | null,
): boolean {
  return pending !== null || state !== null;
}

export function useCanvasNodeResize<T>(params: UseCanvasNodeResizeParams<T>): UseCanvasNodeResizeResult<T> {
  const historyGestureRef = useRef(params.onHistoryGesture);
  historyGestureRef.current = params.onHistoryGesture;
  const {
    nodes,
    scaleRef,
    resizeLockAspectRatio,
    onNodeResizeCommit,
    abortNodeDragForResizeRef,
  } = params;

  const resizePendingRef = useRef<{
    nodeId: string;
    mode: CanvasTileResizeMode;
    pointerId: number;
  } | null>(null);
  const resizeListenersCleanupRef = useRef<(() => void) | null>(null);

  const resizeStateRef = useRef<{
    nodeId: string;
    startX: number; startY: number;
    startWidth: number;
    startHeight: number;
    nodeScreenLeft: number;
    nodeScreenTop: number;
    pointerToCornerOffsetX: number;
    pointerToCornerOffsetY: number;
    aspectRatio: number;
    finalWidth: number;
    finalHeight: number;
    debugLastLogAtMs: number;
    mode: CanvasTileResizeMode;
  } | null>(null);
  const [resizeNodeId, setResizeNodeId] = useState<string | null>(null);
  const [resizeDimensions, setResizeDimensions] = useState<CanvasResizeLiveDimensions | null>(null);
  const rafResizeRef = useRef<number | null>(null);

  // §0.5 K5.3: 同步读 ref，禁止 React state
  const isResizeBlockingDrag = useCallback(
    () => isResizeSessionBlocking(resizePendingRef.current, resizeStateRef.current),
    [],
  );

  const clearResizeGesture = useCallback(() => {
    resizePendingRef.current = null;
    resizeStateRef.current = null;
    resizeListenersCleanupRef.current?.();
    resizeListenersCleanupRef.current = null;
    if (rafResizeRef.current) {
      cancelAnimationFrame(rafResizeRef.current);
      rafResizeRef.current = null;
    }
    setResizeNodeId(null);
    setResizeDimensions(null);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, []);

  const onNodeResizeCommitRef = useRef(onNodeResizeCommit);
  onNodeResizeCommitRef.current = onNodeResizeCommit;

  const finishResizeGesture = useCallback(
    (options: { commit: boolean; reason: string }) => {
      const rs = resizeStateRef.current;
      const pending = resizePendingRef.current;
      const nodeId = rs?.nodeId ?? pending?.nodeId;
      if (options.commit && rs) {
        const finalScale = scaleRef.current > 0 ? scaleRef.current : 1;
        log('InfiniteCanvasResize', 'resize_end', {
          nodeId: rs.nodeId,
          committed: true,
          finalWidth: rs.finalWidth,
          finalHeight: rs.finalHeight,
          finalScale,
          resizeLockAspectRatio,
          reason: options.reason,
        });
        onNodeResizeCommitRef.current?.({
          id: rs.nodeId,
          width: rs.finalWidth,
          height: rs.finalHeight,
        });
      } else if (nodeId) {
        log('InfiniteCanvasResize', 'resize_end', {
          nodeId,
          committed: false,
          reason: options.reason,
        });
      }
      clearResizeGesture();
      if (nodeId) historyGestureRef.current?.({ kind: "resize", phase: options.commit ? "end" : "cancel" });
    },
    [clearResizeGesture, scaleRef, resizeLockAspectRatio],
  );
  const finishResizeGestureRef = useRef(finishResizeGesture);
  finishResizeGestureRef.current = finishResizeGesture;

  const edgeNodeSnapshotMap = useMemo(() => {
    const m = new Map<string, CanvasNode<T>>();
    for (const n of nodes) {
      if (resizeNodeId === n.id && resizeDimensions) {
        m.set(n.id, { ...n, width: resizeDimensions.width, height: resizeDimensions.height });
      } else {
        m.set(n.id, n);
      }
    }
    return m;
  }, [nodes, resizeNodeId, resizeDimensions]);

  const startResize = useCallback((nodeId: string, e: React.PointerEvent, mode: CanvasTileResizeMode = 'se') => {
    e.preventDefault();
    const nodeFound = nodes.find((n) => n.id === nodeId);
    if (!nodeFound) return;
    historyGestureRef.current?.({ kind: "resize", phase: "start", nodeId });

    resizeListenersCleanupRef.current?.();
    resizeListenersCleanupRef.current = null;

    const sessionPointerId = e.pointerId;
    resizePendingRef.current = { nodeId, mode, pointerId: sessionPointerId };
    log('InfiniteCanvasResize', 'resize_session_start', { nodeId, mode, pointerId: sessionPointerId });

    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = nodeFound.width;
    const startHeight = nodeFound.height;
    const resizeCursor =
      mode === 'e' ? 'ew-resize' : mode === 's' ? 'ns-resize' : 'nwse-resize';
    const nodeEl = (e.currentTarget as HTMLElement | null)?.closest('[data-canvas-node]') as HTMLElement | null;
    const nodeRect = nodeEl?.getBoundingClientRect();
    const nodeScreenLeft = nodeRect?.left ?? 0;
    const nodeScreenTop = nodeRect?.top ?? 0;
    const scaleAtStart = scaleRef.current > 0 ? scaleRef.current : 1;
    const { offsetX: pointerToCornerOffsetX, offsetY: pointerToCornerOffsetY } =
      computePointerToCornerOffset({
        mode,
        startX,
        startY,
        startWidth,
        startHeight,
        nodeScreenLeft,
        nodeScreenTop,
        scale: scaleAtStart,
      });
    const aspectRatio = nodeFound.width / nodeFound.height;
    let hasDragged = false;

    const onPointerMove = (ev: PointerEvent) => {
      if (ev.pointerId !== sessionPointerId) return;
      if (!hasDragged) {
        if (
          !exceedsResizeActivationThreshold(
            startX,
            startY,
            ev.clientX,
            ev.clientY,
            CANVAS_TILE_RESIZE_ACTIVATION_THRESHOLD_PX,
          )
        ) {
          return;
        }
        hasDragged = true;
        e.stopPropagation();
        resizeStateRef.current = {
          nodeId,
          startX,
          startY,
          startWidth,
          startHeight,
          nodeScreenLeft,
          nodeScreenTop,
          pointerToCornerOffsetX,
          pointerToCornerOffsetY,
          aspectRatio,
          finalWidth: startWidth,
          finalHeight: startHeight,
          debugLastLogAtMs: 0,
          mode,
        };
        setResizeNodeId(nodeId);
        setResizeDimensions({
          width: startWidth,
          height: startHeight,
          pointerClientX: ev.clientX,
          pointerClientY: ev.clientY,
        });
        document.body.style.cursor = resizeCursor;
        document.body.style.userSelect = 'none';
        log('InfiniteCanvasResize', 'resize_active', {
          nodeId,
          mode,
          startX,
          startY,
          scaleAtStart,
          nodeScreenLeft,
          nodeScreenTop,
          startWidth,
          startHeight,
          pointerToCornerOffsetX,
          pointerToCornerOffsetY,
        });
        abortNodeDragForResizeRef.current('resize_threshold_crossed');
      }
      const rs = resizeStateRef.current;
      if (!rs) return;
      const scale = scaleRef.current > 0 ? scaleRef.current : 1;
      const { width: newWidth, height: newHeight } = computeTileResizeDimensions({
        mode: rs.mode,
        lockAspectRatio: resizeLockAspectRatio,
        scale,
        startX: rs.startX,
        startY: rs.startY,
        startWidth: rs.startWidth,
        startHeight: rs.startHeight,
        aspectRatio: rs.aspectRatio,
        nodeScreenLeft: rs.nodeScreenLeft,
        nodeScreenTop: rs.nodeScreenTop,
        pointerToCornerOffsetX: rs.pointerToCornerOffsetX,
        pointerToCornerOffsetY: rs.pointerToCornerOffsetY,
        clientX: ev.clientX,
        clientY: ev.clientY,
      });
      rs.finalWidth = newWidth;
      rs.finalHeight = newHeight;
      setResizeDimensions({
        width: newWidth,
        height: newHeight,
        pointerClientX: ev.clientX,
        pointerClientY: ev.clientY,
      });
      const now = Date.now();
      if (now - rs.debugLastLogAtMs >= 120) {
        rs.debugLastLogAtMs = now;
        log('InfiniteCanvasResize', 'resize_move', {
          nodeId: rs.nodeId,
          pointerX: ev.clientX,
          pointerY: ev.clientY,
          scale,
          newWidth,
          newHeight,
          resizeLockAspectRatio,
        });
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (ev.pointerId !== sessionPointerId) return;
      finishResizeGestureRef.current({
        commit: hasDragged && resizeStateRef.current !== null,
        reason: 'pointerup',
      });
    };

    const onPointerCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== sessionPointerId) return;
      if (resizeStateRef.current) return;
      finishResizeGestureRef.current({ commit: false, reason: 'pointercancel' });
    };

    resizeListenersCleanupRef.current = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
  }, [nodes, resizeLockAspectRatio, scaleRef, abortNodeDragForResizeRef]);

  return {
    resizeNodeId,
    resizeDimensions,
    edgeNodeSnapshotMap,
    isResizeBlockingDrag,
    startResize,
    clearResizeGesture,
    finishResizeGesture,
  };
}
