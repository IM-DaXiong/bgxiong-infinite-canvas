/**
 * canvasRootListenerBinder — IC 根节点原生 listener 唯一注册点（K6）
 */
import {
  captureMarqueeDomSnapshot,
  hitMarqueeFromSnapshot,
  marqueeRectToScreenBox,
  type MarqueeDomSnapshot,
} from '../interaction/collectMarqueeHitNodeIdsFromDom';
import { log, flushFrontendLogs } from '../core/diagnostics';
import type { CanvasRootListenerRuntime } from './canvasRootListenerTypes';
export type { CanvasRootListenerRuntime } from './canvasRootListenerTypes';
import { blurActiveEditableForMarquee } from './canvasMarqueeFocus';
import { createCanvasRootMouseUpHandler } from './canvasRootListenerMouseUp';
import { createCanvasRootWheelTouchHandlers } from './canvasRootListenerWheelTouch';
import {
  claimHostPinchOwner,
  releaseHostPinchOwner,
  type HostPinchOwner,
} from '../core/hostServices';
import { DATA_ATTR_EDGE_HIT } from '../domain/canvas-connector/interaction/portDomContract';

/** INV-CANVAS-XWIN-COPY-12: leave export set = primary node ∪ originMultiPositions keys. */
export function assembleExportNodeIds(
  nodeId: string,
  originMultiPositions: Record<string, { x: number; y: number }>,
): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    const t = id.trim();
    if (!t || seen.has(t)) return;
    seen.add(t);
    ids.push(t);
  };
  push(nodeId);
  for (const id of Object.keys(originMultiPositions)) push(id);
  return ids;
}

export function bindCanvasRootListeners(
  el: HTMLElement,
  getRuntime: () => CanvasRootListenerRuntime,
): () => void {
  let lastMarqueeHitLogKey = "";
  let marqueeSnapshot: MarqueeDomSnapshot | null = null;

  // ===== mousedown =====
  const handleMouseDown = (e: MouseEvent) => {
    if (getRuntime().disabled) return;

    if (e.button === 1) {
      if (getRuntime().isResizeBlockingDrag()) return;
      e.preventDefault();
      e.stopPropagation();
      getRuntime().onHistoryGesture?.({ kind: "pan", phase: "start" });
      getRuntime().panStateRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        originPanX: getRuntime().panRef.current.x,
        originPanY: getRuntime().panRef.current.y,
      };
      getRuntime().setIsMiddlePanning(true);
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';
      return;
    }

    if (e.button === 0) {
      if (getRuntime().isResizeBlockingDrag()) return;

      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const nodeEl = target.closest('[data-canvas-node]');
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;

      const onCanvasPort = target.closest('[data-canvas-port]');
      if (onCanvasPort) return;
      if (target.closest(`[${DATA_ATTR_EDGE_HIT}]`)) return;

      if (nodeEl && isCtrlOrMeta && !target.closest('[data-canvas-ui]')) {
        if (!getRuntime().interactionPolicyRef.current.allowMarquee) return;
        const nodeId = nodeEl.getAttribute('data-node-id');
        if (!nodeId) return;
        // INV-SEG-DEL-SEL-08: suppress follow-up click punching the inspector.
        e.preventDefault();
        blurActiveEditableForMarquee();
        getRuntime().clearPendingClick("marquee-start-on-node");
        getRuntime().clickIntentRef.current = null;
        document.body.style.cursor = 'crosshair';
        document.body.style.userSelect = 'none';
        getRuntime().setIsMarqueeActive(true);
        getRuntime().marqueeStateRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          originNodeId: nodeId,
        };
        getRuntime().marqueeGestureActiveRef.current = true;
        lastMarqueeHitLogKey = "";
        getRuntime().lastMarqueeRectRef.current = { left: e.clientX, top: e.clientY, width: 0, height: 0 };
        getRuntime().setMarqueeRectState({ left: e.clientX, top: e.clientY, width: 0, height: 0 });
        marqueeSnapshot = captureMarqueeDomSnapshot(el, el);
        return;
      }

      if (
        nodeEl &&
        !target.closest('[data-canvas-ui]') &&
        !target.closest('[data-canvas-resize-handle]')
      ) {
        if (!getRuntime().interactionPolicyRef.current.allowNodeDrag) {
          return;
        }
        const nodeId = nodeEl.getAttribute('data-node-id');
        if (!nodeId) return;
        getRuntime().handleNodeMouseDown?.(e, nodeEl as HTMLElement, nodeId);
      } else if (!target.closest('[data-canvas-ui]') && !target.closest('[data-canvas-menu]')) {
        if (!getRuntime().interactionPolicyRef.current.allowMarquee) {
          return;
        }
        // INV-SEG-DEL-SEL-08: suppress follow-up click punching the inspector.
        e.preventDefault();
        blurActiveEditableForMarquee();
        getRuntime().clearPendingClick("marquee-start-on-blank");
        getRuntime().clickIntentRef.current = null;
        document.body.style.cursor = 'crosshair';
        document.body.style.userSelect = 'none';
        getRuntime().setIsMarqueeActive(true);

        getRuntime().marqueeStateRef.current = {
          startX: e.clientX,
          startY: e.clientY,
        };
        getRuntime().marqueeGestureActiveRef.current = true;
        lastMarqueeHitLogKey = "";
        getRuntime().lastMarqueeRectRef.current = { left: e.clientX, top: e.clientY, width: 0, height: 0 };

        getRuntime().applyBoxSelection(new Set());
        log("IC_MARQUEE_DOM_HIT", "marquee_start", {
          clientX: e.clientX,
          clientY: e.clientY,
          clearedSelection: true,
        });
        getRuntime().setMarqueeRectState({ left: e.clientX, top: e.clientY, width: 0, height: 0 });
        marqueeSnapshot = captureMarqueeDomSnapshot(el, el);
      }
    }
  };

  // ===== mousemove =====
  const handleMouseMove = (ev: MouseEvent) => {
    const pd = getRuntime().panStateRef.current;
    if (pd) {
      getRuntime().panTo(pd.originPanX + (ev.clientX - pd.startX), pd.originPanY + (ev.clientY - pd.startY), "pan", { source: "user", kind: "pan" });
      return;
    }

    const md = getRuntime().marqueeStateRef.current;
    if (!md) return;

    const dx = ev.clientX - md.startX;
    const dy = ev.clientY - md.startY;
    const left = dx >= 0 ? md.startX : ev.clientX;
    const top = dy >= 0 ? md.startY : ev.clientY;
    const width = Math.abs(dx);
    const height = Math.abs(dy);
    const rect = { left, top, width, height };
    getRuntime().lastMarqueeRectRef.current = rect;
    getRuntime().setMarqueeRectState(rect);

    if (width <= 5 || height <= 5) return;

    const boxScreen = marqueeRectToScreenBox(rect);
    if (!marqueeSnapshot) marqueeSnapshot = captureMarqueeDomSnapshot(el, el);
    const diagnostics = hitMarqueeFromSnapshot(marqueeSnapshot, boxScreen);
    const hitIds = diagnostics.hitIds;
    const hitKey = String(hitIds.size);
    if (hitKey !== lastMarqueeHitLogKey) {
      lastMarqueeHitLogKey = hitKey;
      log("IC_MARQUEE_DOM_HIT", "marquee_move_commit", {
        box: {
          left: boxScreen.left,
          top: boxScreen.top,
          right: boxScreen.right,
          bottom: boxScreen.bottom,
        },
        hitCount: hitIds.size,
        mountedTileCount: marqueeSnapshot.tiles.length,
        prevSelectedCount: getRuntime().boxSelectedNodeIdsRef.current.size,
      });
    }
    getRuntime().applyBoxSelection(hitIds);
  };

  const handleMouseUp = createCanvasRootMouseUpHandler(getRuntime, el);
  const wheelTouch = createCanvasRootWheelTouchHandlers(el, getRuntime);
  const {
    handleWheel,
    handleContextMenu,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handlePointerDownDiag,
    handlePointerMoveDiag,
    handleGestureDiag,
    handleDblClick,
    dispose: disposeWheelTouch,
  } = wheelTouch;

  // ===== 注册 =====
  el.addEventListener('mousedown', handleMouseDown);
  window.addEventListener('mousemove', handleMouseMove);
  window.addEventListener('mouseup', handleMouseUp);
  el.addEventListener('wheel', handleWheel, { passive: false });
  const handleHostMouseLeave = (ev: MouseEvent) => {
    const rt = getRuntime();
    const d = rt.dragStateRef.current;
    const nodeId = d?.nodeId ?? null;
    const hasMoved = Boolean(d?.hasMoved);
    const exportNodeIds = d ? assembleExportNodeIds(d.nodeId, d.originMultiPositions) : [];
    if (d) {
      log("InfiniteCanvasDrag", "leave_abort", {
        nodeId,
        hasMoved,
        exportNodeIds,
        clientX: ev.clientX,
        clientY: ev.clientY,
        buttons: ev.buttons,
      });
      void flushFrontendLogs();
    }
    try {
      if (nodeId && hasMoved) {
        rt.onNodeDragLeaveHostRef.current?.({ nodeId, hasMoved, exportNodeIds });
      }
    } finally {
      if (d) {
        rt.abortNodeDragForResizeRef.current("host_leave");
      }
    }
  };
  el.addEventListener('mouseleave', handleHostMouseLeave);
  el.addEventListener('contextmenu', handleContextMenu);
  el.addEventListener('dblclick', handleDblClick);
  el.addEventListener('touchstart', handleTouchStart, { passive: false });
  el.addEventListener('touchmove', handleTouchMove, { passive: false });
  el.addEventListener('touchend', handleTouchEnd);
  el.addEventListener('touchcancel', handleTouchEnd);
  el.addEventListener('pointerdown', handlePointerDownDiag);
  el.addEventListener('pointermove', handlePointerMoveDiag);
  el.addEventListener('gesturestart', handleGestureDiag);
  el.addEventListener('gesturechange', handleGestureDiag);
  el.addEventListener('gestureend', handleGestureDiag);

  const hostPinchOwner: HostPinchOwner = {
    zoomAtViewportCenter: (ratio) => {
      const rt = getRuntime();
      if (rt.disabled || rt.isResizeBlockingDrag()) return;
      const r = el.getBoundingClientRect();
      const origin = {
        x: rt.renderContentBoundsRef.current.minX,
        y: rt.renderContentBoundsRef.current.minY,
      };
      rt.zoomAt(r.width / 2, r.height / 2, ratio, origin, { source: "user", kind: "wheel" });
      rt.flushNotify();
    },
    isDisabled: () => getRuntime().disabled,
  };
  const handlePointerEnter = () => {
    claimHostPinchOwner(hostPinchOwner);
  };
  const handlePointerLeave = () => {
    releaseHostPinchOwner(hostPinchOwner);
  };
  el.addEventListener('pointerenter', handlePointerEnter);
  el.addEventListener('pointerleave', handlePointerLeave);

  return () => {
    el.removeEventListener('pointerenter', handlePointerEnter);
    el.removeEventListener('pointerleave', handlePointerLeave);
    releaseHostPinchOwner(hostPinchOwner);
    el.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', handleMouseUp);
    el.removeEventListener('wheel', handleWheel);
    el.removeEventListener('mouseleave', handleHostMouseLeave);
    el.removeEventListener('contextmenu', handleContextMenu);
    el.removeEventListener('dblclick', handleDblClick);
    el.removeEventListener('touchstart', handleTouchStart);
    el.removeEventListener('touchmove', handleTouchMove);
    el.removeEventListener('touchend', handleTouchEnd);
    el.removeEventListener('touchcancel', handleTouchEnd);
    el.removeEventListener('pointerdown', handlePointerDownDiag);
    el.removeEventListener('pointermove', handlePointerMoveDiag);
    el.removeEventListener('gesturestart', handleGestureDiag);
    el.removeEventListener('gesturechange', handleGestureDiag);
    el.removeEventListener('gestureend', handleGestureDiag);
    getRuntime().touchPinchStateRef.current = null;
    disposeWheelTouch();
    // Disposal can follow a host reset/remount. The retiring store still holds
    // the old viewport; publishing it here would overwrite the host's reset.
    // Gesture completion (mouseup/touchend/wheel frame) owns viewport commits.
    const touchPinchRaf = getRuntime().touchPinchRafRef.current;
    if (touchPinchRaf != null) cancelAnimationFrame(touchPinchRaf);
    getRuntime().touchPinchRafRef.current = null;
    getRuntime().touchPinchPendingRef.current = null;
    const rafId = getRuntime().rafRef.current;
    if (rafId != null) cancelAnimationFrame(rafId);
    getRuntime().clearPendingClick("component-cleanup");
    getRuntime().clearResizeGesture();
  };
}
