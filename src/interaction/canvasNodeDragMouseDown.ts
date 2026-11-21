/**
 * canvasNodeDragMouseDown — 节点 mousedown + capture 会话注册（K4 拆分）
 */
import type { ContentBounds, PostCommitFreeze } from '../core/types';
import type { CanvasNode, WorldPosition } from '../types';
import type { DragState } from '../core/types';
import { createDragLogContext, logInfiniteCanvasDrag } from './canvasDragLog';
import type { DragLogContext } from './canvasDragLog';
import { setCanvasTileDragCursor } from './setCanvasTileDragCursor';

export interface CanvasNodeDragMouseDownDeps {
  interactionPolicyRef: React.RefObject<{ allowNodeDrag: boolean }>;
  clearPendingClick: (reason?: string) => void;
  positionMapRef: React.RefObject<Map<string, WorldPosition>>;
  nodesRef: React.RefObject<CanvasNode[]>;
  postCommitFreezeRef: React.MutableRefObject<PostCommitFreeze | null>;
  dragPositionsRef: React.RefObject<Record<string, WorldPosition>>;
  boxSelectedNodeIdsRef: React.RefObject<Set<string>>;
  clickIntentRef: React.MutableRefObject<{ nodeId: string; ctrlKey: boolean; metaKey: boolean; wasSelected: boolean } | null>;
  dragStateRef: React.MutableRefObject<DragState | null>;
  applyBoxSelection: (updater: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  dragLogSeqRef: React.MutableRefObject<number>;
  activeDragLogRef: React.MutableRefObject<DragLogContext | null>;
  scaleRef: React.RefObject<number>;
  panRef: React.RefObject<{ x: number; y: number }>;
  contentBoundsRef: React.RefObject<ContentBounds>;
  frozenPositionsRef: React.MutableRefObject<Map<string, WorldPosition>>;
  frozenContentBoundsRef: React.MutableRefObject<ContentBounds | null>;
  nodeDragSessionCleanupRef: React.MutableRefObject<(() => void) | null>;
  onNodeDragPrepareRef: React.RefObject<((activeNodeId: string) => void) | undefined>;
  resolveDragCompanionIdsRef?: React.RefObject<
    ((primaryNodeId: string) => readonly string[] | null | undefined) | undefined
  >;
}

export function beginCanvasNodeDragMouseDown(
  deps: CanvasNodeDragMouseDownDeps,
  e: MouseEvent,
  nodeEl: HTMLElement,
  nodeId: string,
  processNodeDragPointerMove: (clientX: number, clientY: number) => void,
  finishNodeDragFromEvent: (ev: MouseEvent) => void,
): void {
  const {
    interactionPolicyRef, clearPendingClick, positionMapRef, nodesRef, postCommitFreezeRef,
    dragPositionsRef, boxSelectedNodeIdsRef, clickIntentRef, dragStateRef, applyBoxSelection,
    dragLogSeqRef, activeDragLogRef, scaleRef, panRef, contentBoundsRef, frozenPositionsRef,
    frozenContentBoundsRef, nodeDragSessionCleanupRef, onNodeDragPrepareRef,
    resolveDragCompanionIdsRef,
  } = deps;

  if (!interactionPolicyRef.current.allowNodeDrag) return;
  clearPendingClick();

  // 快照须与当前绘制像素一致
  const snap = new Map<string, WorldPosition>();
  const groupFrameIds = new Set<string>();
  positionMapRef.current.forEach((p, id) => {
    snap.set(id, { x: p.x, y: p.y });
  });
  for (const n of nodesRef.current) {
    if (n.isGroupFrame) groupFrameIds.add(n.id);
    if (!snap.has(n.id)) snap.set(n.id, { x: n.x, y: n.y });
  }
  const postFreeze = postCommitFreezeRef.current;
  if (postFreeze) {
    for (const [id, p] of Object.entries(postFreeze.positions)) {
      snap.set(id, { x: p.x, y: p.y });
    }
  }
  for (const [id, p] of Object.entries(dragPositionsRef.current)) {
    snap.set(id, { x: p.x, y: p.y });
  }

  const pos = snap.get(nodeId);
  if (!pos) return;

  const currentSelected = boxSelectedNodeIdsRef.current;
  const isAlreadySelected = currentSelected.has(nodeId);
  const isCtrl = e.ctrlKey;
  const isMeta = e.metaKey;

  clickIntentRef.current = { nodeId, ctrlKey: isCtrl, metaKey: isMeta, wasSelected: isAlreadySelected };

  setCanvasTileDragCursor(true);
  document.body.style.userSelect = 'none';

  const originMulti: Record<string, WorldPosition> = { [nodeId]: { ...pos } };
  if (isAlreadySelected && currentSelected.size > 1) {
    const draggingFrame = groupFrameIds.has(nodeId);
    for (const sid of currentSelected) {
      if (!draggingFrame && groupFrameIds.has(sid)) continue;
      const p = snap.get(sid);
      if (p) originMulti[sid] = { ...p };
    }
  }
  // Compose-layer companions (e.g. group members) join the drag without selection mutation.
  const companions = resolveDragCompanionIdsRef?.current?.(nodeId) ?? null;
  for (const sid of companions ?? []) {
    if (originMulti[sid]) continue;
    const p = snap.get(sid);
    if (p) originMulti[sid] = { ...p };
  }
  const isMulti = Object.keys(originMulti).length > 1;

  const pointerSession = e.type === 'pointerdown';
  dragStateRef.current = {
    mediaBodyPress: pointerSession,
    startX: e.clientX,
    startY: e.clientY,
    originPos: { ...pos },
    originMultiPositions: isMulti ? originMulti : {},
    nodeId,
    isMulti,
    hasMoved: false,
    onClickIfNoDrag: () => {
      const intent = clickIntentRef.current;
      if (!intent) return;
      const cur = boxSelectedNodeIdsRef.current;
      let newSel: Set<string>;
      if (intent.ctrlKey || intent.metaKey) {
        newSel = new Set(cur);
        if (newSel.has(intent.nodeId)) newSel.delete(intent.nodeId);
        else newSel.add(intent.nodeId);
      } else if (intent.wasSelected && cur.size === 1) {
        newSel = new Set();
      } else {
        newSel = new Set([intent.nodeId]);
      }
      applyBoxSelection(newSel);
    },
  };

  const seq = ++dragLogSeqRef.current;
  activeDragLogRef.current = createDragLogContext(seq, nodeId, e.clientX, e.clientY);
  logInfiniteCanvasDrag("mousedown", {
    seq,
    nodeId,
    isMulti,
    startClientX: e.clientX,
    startClientY: e.clientY,
    originPos: { ...pos },
    originMultiCount: isMulti ? Object.keys(originMulti).length : 0,
    scale: scaleRef.current,
    panX: panRef.current.x,
    panY: panRef.current.y,
    contentBounds: { ...contentBoundsRef.current },
  });

  frozenPositionsRef.current = snap;
  frozenContentBoundsRef.current = { ...contentBoundsRef.current };

  const cleanupFn = nodeDragSessionCleanupRef.current;
  nodeDragSessionCleanupRef.current = null;
  cleanupFn?.();

  const pointerId = (e as MouseEvent & { pointerId?: number }).pointerId;

  onNodeDragPrepareRef.current?.(nodeId);

  const onSessionMove = (ev: MouseEvent) => {
    if (!dragStateRef.current) return;
    ev.preventDefault();
    processNodeDragPointerMove(ev.clientX, ev.clientY);
  };
  const onSessionUp = (ev: MouseEvent) => {
    if (ev.button !== e.button) return;
    finishNodeDragFromEvent(ev);
  };
  const onSessionPointerMove = (ev: PointerEvent) => {
    if (pointerSession ? ev.pointerId !== pointerId : ev.pointerType === 'mouse') return;
    const drag = dragStateRef.current;
    if (!drag) return;
    const wasMoving = drag.hasMoved;
    ev.preventDefault();
    processNodeDragPointerMove(ev.clientX, ev.clientY);
    if (pointerSession) {
      ev.stopPropagation();
      if (!wasMoving && drag.hasMoved) nodeEl.setPointerCapture?.(ev.pointerId);
    }
  };
  const onSessionPointerUp = (ev: PointerEvent) => {
    if (pointerSession ? ev.pointerId !== pointerId : ev.pointerType === 'mouse') return;
    if (ev.button !== e.button) return;
    finishNodeDragFromEvent(ev as unknown as MouseEvent);
  };

  nodeDragSessionCleanupRef.current = () => {
    document.removeEventListener('mousemove', onSessionMove, true);
    document.removeEventListener('mouseup', onSessionUp, true);
    document.removeEventListener('pointermove', onSessionPointerMove, true);
    document.removeEventListener('pointerup', onSessionPointerUp, true);
    if (typeof pointerId === 'number' && 'releasePointerCapture' in nodeEl) {
      try { nodeEl.releasePointerCapture(pointerId); } catch { /* ignore */ }
    }
  };

  if (!pointerSession) {
    document.addEventListener('mousemove', onSessionMove, true);
  }
  // Mouse chords can release the initiating button before the final pointerup.
  document.addEventListener('mouseup', onSessionUp, true);
  document.addEventListener('pointermove', onSessionPointerMove, true);
  document.addEventListener('pointerup', onSessionPointerUp, true);
}
