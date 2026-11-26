/**
 * canvasRootListenerWheelTouch — wheel / touch / contextmenu / 诊断 / dblclick（K6 拆分）
 */
import { parseCanvasWheelForPanZoom, wheelDeltaXY } from '../utils/canvasWheel';
import {
  CANVAS_WHEEL_SESSION_LOCK_IDLE_MS,
  createCanvasWheelGestureSession,
  type CanvasWheelSessionApply,
} from '../utils/canvasWheelGestureSession';
import {
  clearWheelPanSessionLock,
  getTrackpadPanDirection,
  markCtrlWheelZoomThisFrame,
  markWheelPanSessionLock,
} from '../core/hostServices';
import { shouldDeferWheelToNativeScroll } from '../utils/shouldDeferWheelToNativeScroll';
import { createWheelPanGesture } from '../utils/wheelPanGesture';
import { createWheelCoalescer } from '../utils/wheelZoomCoalescer';
import { cancelCanvasViewportZoomAnimation } from '../utils/canvasViewportAnimate';
import type { CanvasRootListenerRuntime } from './canvasRootListenerTypes';
import { clearCanvasTileDragCursorUnlessExportFlight } from '../interaction/setCanvasTileDragCursor';
import { log } from '../core/diagnostics';
import { throttledTopicLog } from '../core/throttledTopicLog';
import { CANVAS_TILE_RESET_SIZE_DBLCLICK } from '../interaction/tileResetEvents';

/** 标题展示区手动双击 → 改名（与 native dblclick 同源） */
export const CANVAS_EDITABLE_TITLE_MANUAL_DBLCLICK = 'canvas-editable-title-manual-dblclick';

function worldOriginFromRenderBounds(
  runtime: CanvasRootListenerRuntime,
): { x: number; y: number } {
  const b = runtime.renderContentBoundsRef.current;
  return { x: b.minX, y: b.minY };
}

export interface CanvasRootWheelTouchHandlers {
  handleWheel: (ev: WheelEvent) => void;
  handleContextMenu: (ev: MouseEvent) => void;
  handleTouchStart: (ev: TouchEvent) => void;
  handleTouchMove: (ev: TouchEvent) => void;
  handleTouchEnd: (ev: TouchEvent) => void;
  handlePointerDownDiag: (ev: PointerEvent) => void;
  handlePointerMoveDiag: (ev: PointerEvent) => void;
  handleGestureDiag: EventListener;
  handleDblClick: (ev: MouseEvent) => void;
  wheelPanGesture: ReturnType<typeof createWheelPanGesture>;
  dispose: () => void;
}

export function createCanvasRootWheelTouchHandlers(
  el: HTMLElement,
  getRuntime: () => CanvasRootListenerRuntime,
): CanvasRootWheelTouchHandlers {
  // ===== wheel =====
  const wheelCoalescer = createWheelCoalescer({
    zoomAt: (ax, ay, factor, origin) => getRuntime().zoomAt(ax, ay, factor, origin, { source: "user", kind: "wheel" }),
    panTo: (x, y) => {
      const runtime = getRuntime();
      const before = runtime.panRef.current;
      runtime.panTo(x, y, "pan", { source: "user", kind: "wheel" });
      const drag = runtime.dragStateRef.current;
      if (!drag) return;
      const pointer = drag.lastPointer ?? { x: drag.startX, y: drag.startY };
      const after = runtime.panRef.current;
      drag.startX += after.x - before.x;
      drag.startY += after.y - before.y;
      runtime.processNodeDragPointerMove?.(pointer.x, pointer.y);
    },
    flushNotify: () => getRuntime().flushNotify(),
    getOrigin: () => worldOriginFromRenderBounds(getRuntime()),
    getPan: () => getRuntime().panRef.current,
  });

  const wheelPanGesture = createWheelPanGesture({
    onPanDelta: (dx, dy) => {
      wheelCoalescer.feedPan(dx, dy);
    },
    onInertiaEnd: () => {
      getRuntime().flushNotify();
    },
  });

  let lastWheelAnchor = { x: 0, y: 0 };

  const applySession = (
    apply: CanvasWheelSessionApply,
    anchorX: number,
    anchorY: number,
    trackpadDirection?: ReturnType<typeof getTrackpadPanDirection>,
  ) => {
    if (apply.kind === "zoom") {
      wheelPanGesture.cancelInertia();
      const zoomFactor = Math.pow(1.08, -apply.zoomDeltaPx / 100);
      markCtrlWheelZoomThisFrame();
      wheelCoalescer.feedZoom(anchorX, anchorY, zoomFactor);
      return;
    }
    markWheelPanSessionLock(Date.now() + CANVAS_WHEEL_SESSION_LOCK_IDLE_MS);
    wheelPanGesture.feedPanDelta(
      trackpadDirection?.reverseX ? -apply.dx : apply.dx,
      trackpadDirection?.reverseY ? -apply.dy : apply.dy,
    );
  };

  const wheelGestureSession = createCanvasWheelGestureSession({
    onDeferredApplies: (applies) => {
      for (const apply of applies) {
        applySession(apply, lastWheelAnchor.x, lastWheelAnchor.y);
        throttledTopicLog("IC_CANVAS_WHEEL", "wheel_raw", {
          action: apply.kind,
          gesture: apply.gesture,
        });
      }
    },
  });

  const handleWheel = (ev: WheelEvent) => {
    if (getRuntime().isResizeBlockingDrag()) return;
    const target = ev.target as Element;
    if (target.closest('[data-ctx-menu-viewport]')) return;
    const scrollEl = target.closest('[data-canvas-ui-scroll]') as HTMLElement | null;
    // C-WHEEL-01：仅当滚动容器能消费本次 delta 时 defer；否则画布缩放/平移
    if (scrollEl && shouldDeferWheelToNativeScroll(scrollEl, ev)) return;
    ev.preventDefault();
    cancelCanvasViewportZoomAnimation("wheel");
    const r = el.getBoundingClientRect();
    const anchorX = ev.clientX - r.left - el.clientLeft;
    const anchorY = ev.clientY - r.top - el.clientTop;
    lastWheelAnchor = { x: anchorX, y: anchorY };
    const parsed = parseCanvasWheelForPanZoom(ev, el);
    if (!parsed) return;
    const { dx: pixelDx, dy: pixelDy } = wheelDeltaXY(ev, el);
    const applies = wheelGestureSession.consume({
      parsed,
      pixelDx,
      pixelDy,
      deltaMode: ev.deltaMode,
      ctrlKey: ev.ctrlKey,
      metaKey: ev.metaKey,
      nowMs: Date.now(),
    });

    // INV-FE-LOG-HOT-01: 每个 wheel 事件一条 INFO 会把 frontend log 刷到数百 MB；
    // 仅降密度，topic 与字段不变（INV-CANVAS-WHEEL-PAN-03 定责依赖）
    throttledTopicLog('IC_CANVAS_WHEEL', 'wheel_raw', {
      action: parsed.action,
      gesture: applies[0]?.gesture ?? "pending_zoom",
      ctrlKey: ev.ctrlKey,
      metaKey: ev.metaKey,
      altKey: ev.altKey,
      deltaX: ev.deltaX,
      deltaY: ev.deltaY,
      deltaMode: ev.deltaMode,
      parsedDx: parsed.action === 'pan' ? parsed.dx : undefined,
      parsedDy: parsed.action === 'pan' ? parsed.dy : undefined,
      zoomDeltaPx: parsed.action === 'zoom' ? parsed.zoomDeltaPx : undefined,
    });

    // Apply the preference after classification, before coalescing and inertia.
    const trackpadDirection = ev.deltaMode === WheelEvent.DOM_DELTA_PIXEL &&
      !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey
      ? getTrackpadPanDirection()
      : undefined;
    for (const apply of applies) {
      applySession(apply, anchorX, anchorY, trackpadDirection);
    }
  };

  // ===== 鍙抽敭绌虹櫧 =====
  const handleContextMenu = (ev: MouseEvent) => {
    const onBlank = getRuntime().onBlankContextMenuRef.current;
    if (!onBlank) return;
    const target = ev.target as Element;
    // Node right-click should be handled by node itself (React onContextMenu).
    // Do NOT treat it as blank context menu, otherwise it may race with node menu.
    if (target.closest('[data-node-tile]')) return;
    if (target.closest('[data-canvas-node]')) return;
    if (target.closest('[data-canvas-ui]')) return;
    if (target.closest('[data-canvas-menu]')) return;
    ev.preventDefault();
    onBlank(ev);
  };

  // ===== 澶氱偣瑙︽懜锛氬弻鎸囨崗鍚堢缉鏀?+ 鍙屾寚鎷栨嫿骞崇Щ =====
  /**
   * 杩涘叆鍙屾寚鎵嬪娍鏃讹紝蹇呴』鎶婁换浣曞浜庢椿鍔ㄤ腑鐨勯紶鏍囬┍鍔ㄧ姸鎬佹竻绌猴紝
   * 鍚﹀垯鑻ョ敤鎴峰厛鍗曟寚锛堣娴忚鍣ㄦā鎷熶负 mousedown锛夊啀钀界浜屾寚锛屼細鍑虹幇"鎷栧姩 + 鎹忓悎"浜掔浉骞叉壈銆?
   */
  const cancelMouseDrivenForPinch = () => {
    const rafId = getRuntime().rafRef.current;
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      getRuntime().rafRef.current = null;
    }
    getRuntime().pendingDeltaRef.current = null;
    if (getRuntime().dragStateRef.current) {
      getRuntime().dragStateRef.current = null;
      getRuntime().onDragStateChangeRef.current?.(false);
      getRuntime().setDraggingId(null);
    }
    getRuntime().frozenPositionsRef.current.clear();
    getRuntime().frozenContentBoundsRef.current = null;
    getRuntime().panStateRef.current = null;
    getRuntime().marqueeStateRef.current = null;
    getRuntime().setMarqueeRectState(null);
    getRuntime().setIsMarqueeActive(false);
    getRuntime().setIsMiddlePanning(false);
    getRuntime().clearPendingClick();
    clearCanvasTileDragCursorUnlessExportFlight();
    document.body.style.userSelect = '';
  };

  const computeTouchPair = (touches: TouchList) => {
    const t1 = touches[0];
    const t2 = touches[1];
    const dx = t2.clientX - t1.clientX;
    const dy = t2.clientY - t1.clientY;
    const distance = Math.hypot(dx, dy);
    const midpoint = {
      x: (t1.clientX + t2.clientX) / 2,
      y: (t1.clientY + t2.clientY) / 2,
    };
    return { distance, midpoint };
  };

  const handleTouchStart = (ev: TouchEvent) => {
    log('IC_CANVAS_TOUCH', 'touchstart', {
      touches: ev.touches.length,
      targetTouches: ev.targetTouches.length,
      changedTouches: ev.changedTouches.length,
    });
    if (getRuntime().disabled) return;
    if (ev.touches.length >= 2) {
      if (getRuntime().isResizeBlockingDrag()) {
        ev.preventDefault();
        return;
      }
      // 闃绘娴忚鍣ㄩ粯璁ょ殑椤甸潰鎹忓悎 / 婊氬姩绛夋墜鍔?
      ev.preventDefault();
      cancelMouseDrivenForPinch();
      const { distance, midpoint } = computeTouchPair(ev.touches);
      getRuntime().touchPinchStateRef.current = {
        active: true,
        lastDistance: distance,
        lastMidpoint: midpoint,
      };
    }
  };

  const flushTouchPinchFrame = () => {
    getRuntime().touchPinchRafRef.current = null;
    const pending = getRuntime().touchPinchPendingRef.current;
    getRuntime().touchPinchPendingRef.current = null;
    if (!pending) return;
    getRuntime().applyPanDeltaThenZoomAt(
      pending.panDx,
      pending.panDy,
      pending.anchorX,
      pending.anchorY,
      pending.zoomFactor,
      worldOriginFromRenderBounds(getRuntime()),
    );
  };

  const handleTouchMove = (ev: TouchEvent) => {
    const state = getRuntime().touchPinchStateRef.current;
    if (!state?.active) return;
    if (ev.touches.length < 2) return;
    ev.preventDefault();
    const { distance: newDistance, midpoint: newMidpoint } = computeTouchPair(ev.touches);
    if (state.lastDistance > 0 && newDistance > 0) {
      const r = el.getBoundingClientRect();
      const oldAnchorX = state.lastMidpoint.x - r.left;
      const oldAnchorY = state.lastMidpoint.y - r.top;
      const zoomFactor = newDistance / state.lastDistance;
      const panDx = newMidpoint.x - state.lastMidpoint.x;
      const panDy = newMidpoint.y - state.lastMidpoint.y;
      const prev = getRuntime().touchPinchPendingRef.current ?? {
        panDx: 0,
        panDy: 0,
        anchorX: oldAnchorX,
        anchorY: oldAnchorY,
        zoomFactor: 1,
      };
      getRuntime().touchPinchPendingRef.current = {
        panDx: prev.panDx + panDx,
        panDy: prev.panDy + panDy,
        anchorX: oldAnchorX,
        anchorY: oldAnchorY,
        zoomFactor: prev.zoomFactor * (Math.abs(zoomFactor - 1) > 0.001 ? zoomFactor : 1),
      };
      if (getRuntime().touchPinchRafRef.current == null) {
        getRuntime().touchPinchRafRef.current = requestAnimationFrame(flushTouchPinchFrame);
      }
    }
    state.lastDistance = newDistance;
    state.lastMidpoint = newMidpoint;
  };

  const handleTouchEnd = (ev: TouchEvent) => {
    log('IC_CANVAS_TOUCH', 'touchend', {
      touches: ev.touches.length,
      changedTouches: ev.changedTouches.length,
    });
    if (ev.touches.length < 2) {
      getRuntime().touchPinchStateRef.current = null;
      const touchPinchRaf = getRuntime().touchPinchRafRef.current;
      if (touchPinchRaf != null) {
        cancelAnimationFrame(touchPinchRaf);
        flushTouchPinchFrame();
      }
      getRuntime().flushNotify();
    } else {
      // 杩樺墿 鈮? 鎸囨椂閲嶆柊鍩虹嚎鍖栵紝闃叉鏌愪竴鎸囧厛鏉惧紑鍚庡墿涓嬩袱鎸囪窛绂婚鍙樺鑷磋烦涓€涓?
      const { distance, midpoint } = computeTouchPair(ev.touches);
      getRuntime().touchPinchStateRef.current = {
        active: true,
        lastDistance: distance,
        lastMidpoint: midpoint,
      };
    }
    // touchend 娓呯悊 pending click锛堝崟鎸?touchstart 琚祻瑙堝櫒妯℃嫙涓?mousedown 鍚庯紝touchend 鍙兘鍙栨秷 timer锛?
    log("I2I_CANVAS_CLICK", "timer cancelled by touchend", {});
    getRuntime().clearPendingClick("touchend");
  };

  // ===== 璇婃柇锛歅ointerEvent锛堥儴鍒嗛┍鍔ㄥ彧鍙?PointerEvent锛屼笉鍙?TouchEvent锛?====
  // 浠呰褰曞墠鍑犳浜嬩欢锛岀‘璁ゆ槸鍚﹁兘鍦?Win11 瑙︽懜鏉夸笂瑙傛祴鍒?pointerType=touch 鐨勫鎸囦簨浠躲€?
  const pointerLogStateRef = { count: 0 };
  const handlePointerDownDiag = (ev: PointerEvent) => {
    if (ev.pointerType === "mouse") return;
    if (pointerLogStateRef.count >= 30) return;
    pointerLogStateRef.count += 1;
    log('IC_CANVAS_TOUCH', 'pointerdown', {
      pointerType: ev.pointerType,
      pointerId: ev.pointerId,
      clientX: ev.clientX,
      clientY: ev.clientY,
      isPrimary: ev.isPrimary,
    });
  };
  const handlePointerMoveDiag = (ev: PointerEvent) => {
    if (ev.pointerType === "mouse") return;
    if (pointerLogStateRef.count >= 30) return;
    pointerLogStateRef.count += 1;
    log('IC_CANVAS_TOUCH', 'pointermove', {
      pointerType: ev.pointerType,
      pointerId: ev.pointerId,
      isPrimary: ev.isPrimary,
    });
  };
  const handleGestureDiag = (ev: Event) => {
    const ge = ev as Event & { scale?: number; rotation?: number };
    log('IC_CANVAS_TOUCH', 'gesture', {
      type: ev.type,
      scale: ge.scale,
      rotation: ge.rotation,
    });
  };

  // ===== dblclick node (native; bypass React synthetic) =====
  const handleDblClick = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement;
    // INV-CANVAS-TILE-RESET-01: reset-size BEFORE data-canvas-ui early return
    const resetEl = target.closest("[data-canvas-reset-size]") as HTMLElement | null;
    if (resetEl) {
      log("I2I_CANVAS_CLICK", "timer cancelled by dblclick", {
        nodeId:
          ev.target instanceof HTMLElement
            ? (ev.target.closest("[data-canvas-node]") as HTMLElement | null)?.getAttribute("data-node-id")
            : null,
      });
      getRuntime().clearPendingClick("dblclick");
      getRuntime().lastNodeClickRef.current = null;
      resetEl.dispatchEvent(
        new CustomEvent(CANVAS_TILE_RESET_SIZE_DBLCLICK, { bubbles: false }),
      );
      return;
    }
    // data-canvas-ui：编辑控件；data-canvas-editable-title：标题展示（改名，不开工作台）
    if (target.closest("[data-canvas-ui]") || target.closest("[data-canvas-editable-title]")) {
      return;
    }
    // 双击发生时取消任何待处理的单击选中逻辑，防止第二次 mouseup 的选中/取消选中干扰
    log("I2I_CANVAS_CLICK", "timer cancelled by dblclick", { nodeId: ev.target instanceof HTMLElement ? (ev.target.closest('[data-canvas-node]') as HTMLElement | null)?.getAttribute('data-node-id') : null });
    getRuntime().clearPendingClick("dblclick");
    getRuntime().lastNodeClickRef.current = null;
    const onDbl = getRuntime().onNodeDoubleClickRef.current;
    if (!onDbl) return;
    const nodeEl = target.closest('[data-canvas-node]');
    if (!nodeEl) return;
    const nodeId = nodeEl.getAttribute('data-node-id');
    if (!nodeId) return;
    getRuntime().dispatchNodeDoubleClick(nodeId, "native");
  };

  return {
    handleWheel,
    handleContextMenu,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handlePointerDownDiag,
    handlePointerMoveDiag,
    handleGestureDiag,
    handleDblClick,
    wheelPanGesture,
    dispose: () => {
      wheelGestureSession.dispose();
      clearWheelPanSessionLock();
      wheelPanGesture.dispose();
    },
  };
}
