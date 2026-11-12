/**
 * canvasPointerSessionAbort — IC 指针会话强制中断（blur / unmount 等）
 *
 * 与 abortNodeDragForResize 对称：不 commit 半拉子 drag/resize。
 */
import type { ContentBounds, DragState, MarqueePointerState } from './types';
import type { DragLogContext } from '../interaction/canvasDragLog';
import { clearCanvasTileDragCursorUnlessExportFlight } from '../interaction/setCanvasTileDragCursor';

export interface CanvasPointerSessionAbortDeps {
  reason: string;
  activeDragLogRef: React.MutableRefObject<DragLogContext | null>;
  logDrag: (event: string, data: Record<string, unknown>) => void;
  nodeDragSessionCleanupRef: React.MutableRefObject<(() => void) | null>;
  dragStateRef: React.MutableRefObject<DragState | null>;
  rafRef: React.MutableRefObject<number | null>;
  pendingDeltaRef: React.MutableRefObject<{ dx: number; dy: number } | null>;
  setDragSessionActive: React.Dispatch<React.SetStateAction<boolean>>;
  setDraggingId: React.Dispatch<React.SetStateAction<string | null>>;
  setDragPositions: React.Dispatch<React.SetStateAction<Record<string, { x: number; y: number }>>>;
  onDragStateChangeRef: React.RefObject<((isDragging: boolean, activeNodeId?: string) => void) | undefined>;
  panStateRef: React.MutableRefObject<{ startX: number; startY: number; originPanX: number; originPanY: number } | null>;
  marqueeStateRef: React.MutableRefObject<MarqueePointerState | null>;
  setMarqueeRectState: React.Dispatch<React.SetStateAction<{ left: number; top: number; width: number; height: number } | null>>;
  setIsMarqueeActive: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMiddlePanning: React.Dispatch<React.SetStateAction<boolean>>;
  clearPendingClick: (reason?: string) => void;
  frozenPositionsRef: React.MutableRefObject<Map<string, { x: number; y: number }>>;
  frozenContentBoundsRef: React.MutableRefObject<ContentBounds | null>;
  finishResizeGestureRef: React.MutableRefObject<(opts: { commit: boolean; reason: string }) => void>;
}

export function abortCanvasPointerSession(deps: CanvasPointerSessionAbortDeps): void {
  const {
    reason,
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
  } = deps;

  const logCtx = activeDragLogRef.current;
  if (logCtx) {
    logDrag("cancel_blur", {
      seq: logCtx.seq,
      nodeId: logCtx.nodeId,
      elapsedMs: Date.now() - logCtx.startedAtMs,
      reason,
    });
    activeDragLogRef.current = null;
  }

  const cleanupFn = nodeDragSessionCleanupRef.current;
  nodeDragSessionCleanupRef.current = null;
  cleanupFn?.();

  const hadDragState = dragStateRef.current != null;
  const hadMoved = Boolean(dragStateRef.current?.hasMoved);

  dragStateRef.current = null;
  if (rafRef.current != null) {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }
  pendingDeltaRef.current = null;
  setDragSessionActive(false);
  setDraggingId(null);
  setDragPositions({});

  panStateRef.current = null;
  marqueeStateRef.current = null;
  setMarqueeRectState(null);
  setIsMarqueeActive(false);
  setIsMiddlePanning(false);
  clearPendingClick(reason === "blur" ? "window-blur" : reason);
  frozenPositionsRef.current.clear();
  frozenContentBoundsRef.current = null;
  clearCanvasTileDragCursorUnlessExportFlight();
  document.body.style.userSelect = '';

  if (hadDragState) {
    if (hadMoved) {
      onDragStateChangeRef.current?.(false, logCtx?.nodeId);
    } else {
      onDragStateChangeRef.current?.(false);
    }
  }

  finishResizeGestureRef.current({ commit: false, reason });
}
