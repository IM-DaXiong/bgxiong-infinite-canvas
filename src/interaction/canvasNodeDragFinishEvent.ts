/**
 * canvasNodeDragFinishEvent — capture 会话 finishNodeDragFromEvent 逻辑（K4 拆分）
 */
import type { ContentBounds, DragState, PostCommitFreeze } from '../core/types';
import type { WorldPosition } from '../types';
import { DRAG_START_THRESHOLD_PX } from '../constants';
import { applyClickSelectMode } from './applyClickSelectMode';
import type { DragLogContext } from './canvasDragLog';
import { clearCanvasTileDragCursorUnlessExportFlight } from './setCanvasTileDragCursor';

export interface CanvasNodeDragFinishDeps {
  dragStateRef: React.MutableRefObject<DragState | null>;
  rafRef: React.MutableRefObject<number | null>;
  abortNodeDragForResizeRef: React.MutableRefObject<(reason: string) => void>;
  isResizeBlockingDrag: () => boolean;
  teardownNodeDragSession: () => void;
  setDragSessionActive: React.Dispatch<React.SetStateAction<boolean>>;
  nodeScreenCenterFromDrag: (nodeId: string, pointerClientX: number, pointerClientY: number) => { x: number; y: number } | null;
  onNodeDragScreenMoveRef: React.RefObject<NonNullable<import('../types').InfiniteCanvasProps['onNodeDragScreenMove']> | undefined>;
  scaleRef: React.RefObject<number>;
  resolveNodeDragCommitPositions: (d: DragState, dx: number, dy: number) => Record<string, WorldPosition>;
  exportDragPinNodeIdRef?: React.MutableRefObject<string | null>;
  frozenContentBoundsRef: React.MutableRefObject<ContentBounds | null>;
  contentBoundsRef: React.RefObject<ContentBounds>;
  nodesRef: React.RefObject<Array<{ id: string; x: number; y: number; width: number; height: number }>>;
  computeContentBounds: (nodes: Array<{ id: string; x: number; y: number; width: number; height: number }>, override: Record<string, WorldPosition> | null) => ContentBounds;
  activeDragLogRef: React.MutableRefObject<DragLogContext | null>;
  logDrag: (event: string, data: Record<string, unknown>) => void;
  dragCommitHandledRef: React.MutableRefObject<boolean>;
  postCommitFreezeRef: React.MutableRefObject<PostCommitFreeze | null>;
  commitDrag: (positions: Record<string, WorldPosition>) => void;
  setDragPositions: React.Dispatch<React.SetStateAction<Record<string, WorldPosition>>>;
  setDraggingId: React.Dispatch<React.SetStateAction<string | null>>;
  tryManualNodeDoubleClick: (nodeId: string, target?: EventTarget | null) => boolean;
  clearPendingClick: (reason?: string) => void;
  clickIntentRef: React.MutableRefObject<{ nodeId: string; ctrlKey: boolean; metaKey: boolean; wasSelected: boolean } | null>;
  clickSelectMode: "default" | "toggle-single" | "toggle-multi" | "select-add";
  boxSelectedNodeIdsRef: React.RefObject<Set<string>>;
  applyBoxSelection: (updater: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  clickTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  onDragStateChangeRef: React.RefObject<((isDragging: boolean, activeNodeId?: string) => void) | undefined>;
  pendingDeltaRef: React.MutableRefObject<{ dx: number; dy: number } | null>;
  frozenPositionsRef: React.MutableRefObject<Map<string, WorldPosition>>;
}

export function finishCanvasNodeDragFromEvent(deps: CanvasNodeDragFinishDeps, ev: MouseEvent): void {
  const {
    dragStateRef, rafRef, abortNodeDragForResizeRef, isResizeBlockingDrag, teardownNodeDragSession,
    setDragSessionActive, nodeScreenCenterFromDrag, onNodeDragScreenMoveRef, scaleRef,
    resolveNodeDragCommitPositions, exportDragPinNodeIdRef, frozenContentBoundsRef, contentBoundsRef,
    nodesRef, computeContentBounds, activeDragLogRef, logDrag, dragCommitHandledRef, postCommitFreezeRef,
    commitDrag, setDragPositions, setDraggingId, tryManualNodeDoubleClick, clearPendingClick,
    clickIntentRef, clickSelectMode, boxSelectedNodeIdsRef, applyBoxSelection, clickTimerRef,
    onDragStateChangeRef, pendingDeltaRef, frozenPositionsRef,
  } = deps;

  if (isResizeBlockingDrag()) {
    abortNodeDragForResizeRef.current('finish_while_resize');
    return;
  }
  if (rafRef.current) {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }
  teardownNodeDragSession();
  setDragSessionActive(false);

  const d = dragStateRef.current;
  if (d && d.hasMoved) {
    const screenDx = ev.clientX - d.startX;
    const screenDy = ev.clientY - d.startY;
    const screenDist = Math.sqrt(screenDx * screenDx + screenDy * screenDy);
    if (screenDist < DRAG_START_THRESHOLD_PX) {
      d.hasMoved = false;
    }
    if (d.hasMoved) {
      const center = d.isMulti ? null : nodeScreenCenterFromDrag(d.nodeId, ev.clientX, ev.clientY);
      onNodeDragScreenMoveRef.current?.({
        clientX: ev.clientX,
        clientY: ev.clientY,
        nodeId: d.nodeId,
        isMulti: d.isMulti,
        nodeScreenCenterX: center?.x,
        nodeScreenCenterY: center?.y,
        phase: "release",
      });
      const scale = scaleRef.current > 0 ? scaleRef.current : 1;
      const dx = (ev.clientX - d.startX) / scale;
      const dy = (ev.clientY - d.startY) / scale;
      const finalPositions = resolveNodeDragCommitPositions(d, dx, dy);
      const exportPinCommit = Boolean(
        exportDragPinNodeIdRef?.current && exportDragPinNodeIdRef.current === d.nodeId,
      );
      const stableBounds =
        frozenContentBoundsRef.current ??
        contentBoundsRef.current ??
        computeContentBounds(nodesRef.current, finalPositions);
      const logCtx = activeDragLogRef.current;
      if (logCtx) {
        logDrag('mouseup_commit', {
          seq: logCtx.seq,
          nodeId: d.nodeId,
          isMulti: d.isMulti,
          endClientX: ev.clientX,
          endClientY: ev.clientY,
          scale,
          worldDx: dx,
          worldDy: dy,
          finalPositionsCount: Object.keys(finalPositions).length,
          frozenContentBounds: stableBounds,
          via: 'capture_session',
          exportPinCommit,
        });
      }
      dragCommitHandledRef.current = ev.button === 0;
      postCommitFreezeRef.current = {
        positions: finalPositions,
        contentBounds: stableBounds,
        armedAtMs: Date.now(),
      };
      commitDrag(finalPositions);
      setDragPositions(finalPositions);
      setDraggingId(null);
    }
  } else if (d && !d.hasMoved) {
    dragCommitHandledRef.current = ev.button === 0;
    if (!d.mediaBodyPress && !tryManualNodeDoubleClick(d.nodeId, ev.target)) {
      clearPendingClick("mousedown-new-click");
      const intent = clickIntentRef.current;
      if (intent) {
        if (clickSelectMode === "select-add" || clickSelectMode === "toggle-multi") {
          const newSel = applyClickSelectMode({
            mode: clickSelectMode,
            intent,
            currentSelected: boxSelectedNodeIdsRef.current,
          });
          applyBoxSelection(newSel);
        } else {
          clickTimerRef.current = setTimeout(() => {
            clickTimerRef.current = null;
            const newSel = applyClickSelectMode({
              mode: clickSelectMode,
              intent,
              currentSelected: boxSelectedNodeIdsRef.current,
            });
            applyBoxSelection(newSel);
          }, 250);
        }
      }
    }
  }

  if (d) {
    onDragStateChangeRef.current?.(false);
  }
  dragStateRef.current = null;
  pendingDeltaRef.current = null;
  frozenPositionsRef.current.clear();
  frozenContentBoundsRef.current = null;
  const logCtx = activeDragLogRef.current;
  if (logCtx) {
    logDrag("end", { seq: logCtx.seq, nodeId: logCtx.nodeId, elapsedMs: Date.now() - logCtx.startedAtMs });
    activeDragLogRef.current = null;
  }
  clearCanvasTileDragCursorUnlessExportFlight();
  document.body.style.userSelect = '';
}
