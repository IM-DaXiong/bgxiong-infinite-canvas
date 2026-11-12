/**
 * wheelZoomCoalescer — 单帧合并 wheel 缩放/平移，避免 burst 多次 store.mutate 导致 pan 漂移。
 */

import { throttledTopicLog } from '../core/throttledTopicLog';

export interface WheelCoalescerFlushArgs {
  zoomAt: (
    anchorX: number,
    anchorY: number,
    zoomFactor: number,
    origin: { x: number; y: number },
  ) => void;
  panTo: (x: number, y: number) => void;
  flushNotify: () => void;
  getOrigin: () => { x: number; y: number };
  getPan: () => { x: number; y: number };
}

export interface WheelCoalescer {
  feedZoom: (anchorX: number, anchorY: number, zoomFactor: number) => void;
  feedPan: (dx: number, dy: number) => void;
  dispose: () => void;
}

export function createWheelCoalescer(args: WheelCoalescerFlushArgs): WheelCoalescer {
  let rafId: number | null = null;
  let zoomEventCount = 0;
  let panEventCount = 0;
  let netZoomFactor = 1;
  let panDx = 0;
  let panDy = 0;
  let anchorX = 0;
  let anchorY = 0;

  const flush = () => {
    rafId = null;
    const zCount = zoomEventCount;
    const pCount = panEventCount;
    const factor = netZoomFactor;
    const dx = panDx;
    const dy = panDy;
    const ax = anchorX;
    const ay = anchorY;

    zoomEventCount = 0;
    panEventCount = 0;
    netZoomFactor = 1;
    panDx = 0;
    panDy = 0;

    const origin = args.getOrigin();
    let didMutate = false;
    let appliedDPan: { x: number; y: number } | undefined;
    let panBefore: { x: number; y: number } | undefined;

    if (Math.abs(factor - 1) > 1e-9) {
      args.zoomAt(ax, ay, factor, origin);
      didMutate = true;
    }

    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      const p = args.getPan();
      // INV-CANVAS-WHEEL-PAN: panTo(p - d); same-sign map => push-paper like middle-button
      appliedDPan = { x: -dx, y: -dy };
      panBefore = { x: p.x, y: p.y };
      args.panTo(p.x + appliedDPan.x, p.y + appliedDPan.y);
      didMutate = true;
    }

    if (didMutate) {
      const pan = args.getPan();
      // INV-FE-LOG-HOT-01: 每帧一条 INFO，节流降密度；appliedDPan/panBefore 字段保留
      throttledTopicLog('IC_CANVAS_WHEEL', 'wheel_flush', {
        zoomEventCount: zCount,
        panEventCount: pCount,
        netZoomFactor: factor,
        panDelta: { dx, dy },
        appliedDPan,
        panBefore,
        anchorX: ax,
        anchorY: ay,
        origin,
        resultViewport: { panX: pan.x, panY: pan.y },
      });
      args.flushNotify();
    }
  };

  const scheduleFlush = () => {
    if (rafId != null) return;
    rafId = requestAnimationFrame(flush);
  };

  return {
    feedZoom: (ax, ay, zoomFactor) => {
      if (!Number.isFinite(zoomFactor) || zoomFactor <= 0) return;
      zoomEventCount += 1;
      netZoomFactor *= zoomFactor;
      anchorX = ax;
      anchorY = ay;
      scheduleFlush();
    },
    feedPan: (dx, dy) => {
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
      panEventCount += 1;
      panDx += dx;
      panDy += dy;
      scheduleFlush();
    },
    dispose: () => {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      zoomEventCount = 0;
      panEventCount = 0;
      netZoomFactor = 1;
      panDx = 0;
      panDy = 0;
    },
  };
}
