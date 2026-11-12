/**
 * Dev-only canvas perf counters (INV-IC-PERF-1000). Default off.
 * Enable: localStorage.bgxCanvasPerfProbe = "1" in DEV, or window.__BGX_CANVAS_PERF_PROBE__ = true.
 */

import { throttledTopicLog } from './throttledTopicLog';

export type CanvasPerfCounters = {
  geometryRebuild: number;
  liveMapRebuild: number;
  queryWalk: number;
  containsAllHits: number;
  nodeLayerCommit: number;
  edgeLayerCommit: number;
  gbcrCalls: number;
  portVisualNotify: number;
};

const EMPTY: CanvasPerfCounters = {
  geometryRebuild: 0,
  liveMapRebuild: 0,
  queryWalk: 0,
  containsAllHits: 0,
  nodeLayerCommit: 0,
  edgeLayerCommit: 0,
  gbcrCalls: 0,
  portVisualNotify: 0,
};

let counters: CanvasPerfCounters = { ...EMPTY };
let lastFlushAt = 0;
let enabledOverride: boolean | undefined;

export function setCanvasPerfEnabled(enabled: boolean | undefined): void {
  enabledOverride = enabled;
}

function probeEnabled(): boolean {
  if (enabledOverride !== undefined) return enabledOverride;
  if (typeof window === 'undefined') return false;
  try {
    if ((window as unknown as { __BGX_CANVAS_PERF_PROBE__?: boolean }).__BGX_CANVAS_PERF_PROBE__) {
      return true;
    }
    if (!import.meta.env.DEV) return false;
    return window.localStorage?.getItem('bgxCanvasPerfProbe') === '1';
  } catch {
    return false;
  }
}

export function canvasPerfBump(key: keyof CanvasPerfCounters, n = 1): void {
  if (!probeEnabled()) return;
  counters[key] += n;
  const now = Date.now();
  if (now - lastFlushAt < 1000) return;
  lastFlushAt = now;
  const snap = { ...counters };
  throttledTopicLog('InfiniteCanvasPerf', 'probe_window', snap);
}

export function canvasPerfSnapshot(): CanvasPerfCounters {
  return { ...counters };
}

export function canvasPerfReset(): void {
  counters = { ...EMPTY };
}
