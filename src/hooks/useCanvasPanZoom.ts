/**
 * Hook for canvas pan and zoom with anchor-point scaling formula,
 * ensuring stable zoom-to-cursor behavior.
 *
 * 视口 SSOT = canvasViewportStore；transform 与 L1 裁剪经 useSyncExternalStore 同帧读 snapshot。
 */

import { useRef, useCallback, useEffect } from 'react';
import type { CanvasViewportStore, ViewportNotifyKind } from '../core/canvasViewportStore';
import { useCanvasViewportSnapshot } from '../core/canvasViewportStore';
import { zoomAt, type CanvasWorldOrigin } from '../utils/canvasMath';
import {
  cancelCanvasViewportZoomAnimation,
  getCanvasViewportPersistHoldSnapshot,
} from '../utils/canvasViewportAnimate';
import { CANVAS_MIN_SCALE } from '../constants';
import type { CanvasViewportChangeMeta } from '../types';

/** 仅平移时通知宿主的最小间隔（ms），缩放始终立即通知 */
const DEFAULT_PAN_NOTIFY_THROTTLE_MS = 120;

interface UseCanvasPanZoomOptions {
  store: CanvasViewportStore;
  minScale?: number;
  maxScale?: number;
  onChange?: (viewport: CanvasViewport, meta?: CanvasViewportChangeMeta) => void;
  /** 平移时 onChange 节流间隔；缩放/reset 仍立即通知 */
  panNotifyThrottleMs?: number;
}

interface UseCanvasPanZoomReturn {
  viewport: import('../types').CanvasViewport;
  zoomAt: (anchorX: number, anchorY: number, zoomFactor: number, worldOrigin?: CanvasWorldOrigin, meta?: CanvasViewportChangeMeta) => void;
  panTo: (x: number, y: number, notify?: 'pan' | 'immediate', meta?: CanvasViewportChangeMeta) => void;
  applyPanDeltaThenZoomAt: (
    panDx: number,
    panDy: number,
    anchorX: number,
    anchorY: number,
    zoomFactor: number,
    worldOrigin?: CanvasWorldOrigin,
  ) => void;
  reset: (centerX: number, centerY: number) => void;
  flushNotify: () => void;
  panRef: CanvasViewportStore['panRef'];
  scaleRef: CanvasViewportStore['scaleRef'];
}

type CanvasViewport = import('../types').CanvasViewport;

export function useCanvasPanZoom({
  store,
  minScale = CANVAS_MIN_SCALE,
  maxScale = 5.0,
  onChange,
  panNotifyThrottleMs = DEFAULT_PAN_NOTIFY_THROTTLE_MS,
}: UseCanvasPanZoomOptions): UseCanvasPanZoomReturn {
  const viewport = useCanvasViewportSnapshot(store);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const notifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifyMeta = useRef<CanvasViewportChangeMeta | undefined>(undefined);
  const notify = useCallback((viewport: CanvasViewport) => {
    if (notifyMeta.current) onChangeRef.current?.(viewport, notifyMeta.current);
    else onChangeRef.current?.(viewport);
  }, []);

  const flushNotify = useCallback(() => {
    if (notifyTimerRef.current != null) {
      clearTimeout(notifyTimerRef.current);
      notifyTimerRef.current = null;
    }
    const snap = store.getSnapshot();
    notify(snap);
  }, [notify, store]);

  const notifyImmediate = useCallback(() => {
    if (notifyTimerRef.current != null) {
      clearTimeout(notifyTimerRef.current);
      notifyTimerRef.current = null;
    }
    notify(store.getSnapshot());
  }, [notify, store]);

  const schedulePanNotify = useCallback(() => {
    if (!onChangeRef.current) return;
    if (panNotifyThrottleMs <= 0) {
      flushNotify();
      return;
    }
    if (notifyTimerRef.current != null) return;
    notifyTimerRef.current = setTimeout(() => {
      notifyTimerRef.current = null;
      notify(store.getSnapshot());
    }, panNotifyThrottleMs);
  }, [panNotifyThrottleMs, flushNotify, notify, store]);

  useEffect(() => {
    const handler = (_vp: CanvasViewport, kind: ViewportNotifyKind, meta?: CanvasViewportChangeMeta) => {
      notifyMeta.current = meta;
      if (getCanvasViewportPersistHoldSnapshot().held) return;
      if (kind === 'immediate') notifyImmediate();
      else schedulePanNotify();
    };
    store.setNotifyHandler(handler);
    return () => {
      store.setNotifyHandler(undefined);
      if (notifyTimerRef.current != null) clearTimeout(notifyTimerRef.current);
    };
  }, [store, notifyImmediate, schedulePanNotify]);

  const commitViewport = useCallback(
    (next: CanvasViewport, notify: ViewportNotifyKind, meta?: CanvasViewportChangeMeta) => {
      store.mutate(next, notify, meta);
    },
    [store],
  );

  const zoomAtFn = useCallback(
    (anchorX: number, anchorY: number, zoomFactor: number, worldOrigin?: CanvasWorldOrigin, meta?: CanvasViewportChangeMeta) => {
      cancelCanvasViewportZoomAnimation("zoomAt");
      const pan = store.panRef.current;
      const scale = store.scaleRef.current;
      const result = zoomAt(
        anchorX,
        anchorY,
        zoomFactor,
        pan,
        scale,
        Math.min(scale, minScale),
        maxScale,
        worldOrigin,
      );
      commitViewport(
        { panX: result.panX, panY: result.panY, scale: result.scale },
        'immediate',
        meta,
      );
    },
    [minScale, maxScale, commitViewport, store],
  );

  const panTo = useCallback(
    (x: number, y: number, notify: 'pan' | 'immediate' = 'pan', meta?: CanvasViewportChangeMeta) => {
      cancelCanvasViewportZoomAnimation("panTo");
      commitViewport(
        { panX: x, panY: y, scale: store.scaleRef.current },
        notify,
        meta,
      );
    },
    [commitViewport, store],
  );

  const applyPanDeltaThenZoomAt = useCallback(
    (
      panDx: number,
      panDy: number,
      anchorX: number,
      anchorY: number,
      zoomFactor: number,
      worldOrigin?: CanvasWorldOrigin,
    ) => {
      cancelCanvasViewportZoomAnimation("panThenZoom");
      let pan = {
        x: store.panRef.current.x + panDx,
        y: store.panRef.current.y + panDy,
      };
      let scale = store.scaleRef.current;
      if (Number.isFinite(zoomFactor) && Math.abs(zoomFactor - 1) > 1e-9) {
        const result = zoomAt(anchorX, anchorY, zoomFactor, pan, scale, Math.min(scale, minScale), maxScale, worldOrigin);
        pan = { x: result.panX, y: result.panY };
        scale = result.scale;
      }
      const scaleChanged = Math.abs(scale - store.scaleRef.current) > 1e-9;
      commitViewport({ panX: pan.x, panY: pan.y, scale }, scaleChanged ? 'immediate' : 'pan', { source: "user", kind: "wheel" });
    },
    [minScale, maxScale, commitViewport, store],
  );

  const reset = useCallback(
    (centerX: number, centerY: number) => {
      cancelCanvasViewportZoomAnimation("reset");
      commitViewport({ panX: centerX, panY: centerY, scale: 1 }, 'immediate');
    },
    [commitViewport],
  );

  return {
    viewport,
    zoomAt: zoomAtFn,
    panTo,
    applyPanDeltaThenZoomAt,
    reset,
    flushNotify,
    panRef: store.panRef,
    scaleRef: store.scaleRef,
  };
}
