/**
 * canvasViewportStore — IC 视口单一 SSOT（transform · L1 裁剪 · wheel listener 同源）
 */

import { useSyncExternalStore } from 'react';
import type { CanvasViewport, CanvasViewportChangeMeta } from '../types';

export type ViewportNotifyKind = 'pan' | 'immediate' | 'live';

export interface CanvasViewportStore {
  getSnapshot: () => CanvasViewport;
  subscribe: (listener: () => void) => () => void;
  mutate: (next: CanvasViewport, notify: ViewportNotifyKind, meta?: CanvasViewportChangeMeta) => void;
  hydrateExternal: (next: CanvasViewport, meta?: { hydrateKey?: string; silent?: boolean }) => void;
  panRef: { current: { x: number; y: number } };
  scaleRef: { current: number };
  setNotifyHandler: (handler: ((vp: CanvasViewport, kind: ViewportNotifyKind, meta?: CanvasViewportChangeMeta) => void) | undefined) => void;
  getLastHydrateKey: () => string | undefined;
}

function syncRefs(
  panRef: { current: { x: number; y: number } },
  scaleRef: { current: number },
  vp: CanvasViewport,
): void {
  panRef.current = { x: vp.panX, y: vp.panY };
  scaleRef.current = vp.scale;
}

export function createCanvasViewportStore(initial: CanvasViewport): CanvasViewportStore {
  let snapshot: CanvasViewport = { ...initial };
  const listeners = new Set<() => void>();
  const panRef = { current: { x: initial.panX, y: initial.panY } };
  const scaleRef = { current: initial.scale };
  let notifyHandler: ((vp: CanvasViewport, kind: ViewportNotifyKind, meta?: CanvasViewportChangeMeta) => void) | undefined;
  let lastHydrateKey: string | undefined;

  syncRefs(panRef, scaleRef, initial);

  const emit = (): void => {
    for (const listener of listeners) listener();
  };

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    mutate: (next, notify, meta) => {
      snapshot = { panX: next.panX, panY: next.panY, scale: next.scale };
      syncRefs(panRef, scaleRef, snapshot);
      emit();
      if (meta) notifyHandler?.(snapshot, notify, meta);
      else notifyHandler?.(snapshot, notify);
    },
    hydrateExternal: (next, meta) => {
      snapshot = { panX: next.panX, panY: next.panY, scale: next.scale };
      syncRefs(panRef, scaleRef, snapshot);
      if (meta?.hydrateKey != null) lastHydrateKey = meta.hydrateKey;
      if (!meta?.silent) emit();
    },
    panRef,
    scaleRef,
    setNotifyHandler: (handler) => {
      notifyHandler = handler;
    },
    getLastHydrateKey: () => lastHydrateKey,
  };
}

export function useCanvasViewportSnapshot(store: CanvasViewportStore): CanvasViewport {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

export function viewportNearlyEqual(a: CanvasViewport, b: CanvasViewport): boolean {
  return (
    Math.abs(a.panX - b.panX) < 1e-6 &&
    Math.abs(a.panY - b.panY) < 1e-6 &&
    Math.abs(a.scale - b.scale) < 1e-9
  );
}

/** 受控 viewport 渲染期同步：scope 模式跳过；不等才 hydrate，避免多余 emit */
export function syncControlledViewportToStore(
  store: CanvasViewportStore,
  controlledViewport: CanvasViewport | null | undefined,
  scopeKey: string | null | undefined,
): void {
  if (scopeKey != null || controlledViewport == null) return;
  const snap = store.getSnapshot();
  if (!viewportNearlyEqual(snap, controlledViewport)) {
    store.hydrateExternal(controlledViewport, { silent: true });
  }
}
