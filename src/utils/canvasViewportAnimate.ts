/**
 * Smooth zoom-to-scale at host center via zoomAt factor (INV-CANVAS-ZOOM-100-01/03, H-14).
 * Persist only on animationend / cancel (H-06).
 */
import type { CanvasViewport } from "../types";
import { zoomViewportAtHostCenter, type CanvasWorldOrigin } from "./canvasMath";

export const CANVAS_ZOOM_TO_SCALE_DURATION_MS = 280;
export const CANVAS_ZOOM_TO_100_SCALE = 1;
export const CANVAS_ZOOM_SCALE_EPSILON = 1e-4;

export type ViewportZoomAnimatePhase = "frame" | "end" | "cancel";

export type AnimateViewportZoomToScaleArgs = {
  getHostSize: () => { width: number; height: number } | null;
  getViewport: () => CanvasViewport;
  applyViewport: (vp: CanvasViewport, phase: ViewportZoomAnimatePhase) => void;
  targetScale: number;
  minScale: number;
  maxScale: number;
  worldOrigin?: CanvasWorldOrigin;
  durationMs?: number;
};

export type StartCanvasZoomToScaleAnimationArgs = {
  getViewport: () => CanvasViewport;
  applyViewport: (vp: CanvasViewport, phase: ViewportZoomAnimatePhase) => void;
  hostWidth: number;
  hostHeight: number;
  targetScale: number;
  minScale: number;
  maxScale: number;
  worldOrigin?: CanvasWorldOrigin;
  durationMs?: number;
};

export type CanvasViewportPersistHoldSnapshot = {
  held: boolean;
  gen: number;
  epoch: number;
};

let rafId: number | null = null;
let liveCount = 0;
let applyRef:
  | ((vp: CanvasViewport, phase: ViewportZoomAnimatePhase) => void)
  | null = null;
let currentVp: CanvasViewport | null = null;
let persistHoldGen = 0;
let persistHold: CanvasViewportPersistHoldSnapshot = {
  held: false,
  gen: 0,
  epoch: 0,
};
const persistHoldListeners = new Set<() => void>();

function setPersistHold(held: boolean): void {
  if (persistHold.held === held) return;
  persistHoldGen += 1;
  persistHold = { held, gen: persistHoldGen, epoch: persistHoldGen };
  for (const listener of persistHoldListeners) listener();
}

export function isViewportZoomAnimationLive(): boolean {
  return liveCount > 0;
}

export function subscribeCanvasViewportPersistHold(
  listener: () => void,
): () => void {
  persistHoldListeners.add(listener);
  return () => {
    persistHoldListeners.delete(listener);
  };
}

export function getCanvasViewportPersistHoldSnapshot(): CanvasViewportPersistHoldSnapshot {
  return persistHold;
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function finishViewportAnimation(phase?: ViewportZoomAnimatePhase): void {
  if (rafId == null && liveCount <= 0) return;
  if (rafId != null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  const apply = applyRef;
  const vp = currentVp;
  applyRef = null;
  currentVp = null;
  liveCount = 0;
  setPersistHold(false);
  if (apply && vp && phase) {
    apply(vp, phase);
  }
}

export function cancelActiveViewportZoomAnimation(_reason: string): void {
  finishViewportAnimation("cancel");
}

export function discardViewportAnimation(apply: AnimateViewportZoomToScaleArgs["applyViewport"]): void {
  if (applyRef === apply) finishViewportAnimation();
}

export function cancelCanvasViewportZoomAnimation(reason: string): void {
  cancelActiveViewportZoomAnimation(reason);
}

export function animateViewportZoomToScale(
  args: AnimateViewportZoomToScaleArgs,
): boolean {
  cancelActiveViewportZoomAnimation("replace");
  const host = args.getHostSize();
  if (!host || host.width <= 0 || host.height <= 0) return false;
  const start = args.getViewport();
  const clampedTarget = Math.min(
    args.maxScale,
    Math.max(args.minScale, args.targetScale),
  );
  if (Math.abs(start.scale - clampedTarget) < CANVAS_ZOOM_SCALE_EPSILON)
    return false;

  const origin = args.worldOrigin ?? { x: 0, y: 0 };
  startViewportAnimation(args, start, (current, eased, hostNow) => {
    const nextScale = start.scale + (clampedTarget - start.scale) * eased;
    return zoomViewportAtHostCenter(
      hostNow.width,
      hostNow.height,
      nextScale / current.scale,
      current,
      Math.min(current.scale, args.minScale),
      args.maxScale,
      origin,
    );
  });
  return true;
}

type AnimateViewportArgs = Pick<AnimateViewportZoomToScaleArgs,
  "getHostSize" | "getViewport" | "applyViewport" | "durationMs">;

export function animateViewportTo(args: AnimateViewportArgs, target: CanvasViewport): void {
  cancelActiveViewportZoomAnimation("replace");
  const start = args.getViewport();
  if (start.panX === target.panX && start.panY === target.panY && start.scale === target.scale) return;
  startViewportAnimation(args, start, (_current, eased) => eased === 1 ? target : ({
    panX: start.panX + (target.panX - start.panX) * eased,
    panY: start.panY + (target.panY - start.panY) * eased,
    scale: start.scale + (target.scale - start.scale) * eased,
  }));
}

function startViewportAnimation(
  args: AnimateViewportArgs,
  start: CanvasViewport,
  interpolate: (current: CanvasViewport, eased: number, host: { width: number; height: number }) => CanvasViewport,
): void {
  const duration = args.durationMs ?? CANVAS_ZOOM_TO_SCALE_DURATION_MS;
  const startedAt = performance.now();
  currentVp = start;
  applyRef = args.applyViewport;
  liveCount = 1;
  setPersistHold(true);

  const tick = (now: number) => {
    const hostNow = args.getHostSize();
    if (!hostNow || hostNow.width <= 0 || hostNow.height <= 0) {
      cancelActiveViewportZoomAnimation("host_gone");
      return;
    }
    const t = duration <= 0 ? 1 : Math.min(1, (now - startedAt) / duration);
    const next = interpolate(currentVp ?? start, easeOutCubic(t), hostNow);
    currentVp = next;
    if (t >= 1) {
      finishViewportAnimation("end");
      return;
    }
    args.applyViewport(next, "frame");
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
}

export function startCanvasZoomToScaleAnimation(
  args: StartCanvasZoomToScaleAnimationArgs,
): boolean {
  const hostW = args.hostWidth;
  const hostH = args.hostHeight;
  return animateViewportZoomToScale({
    getHostSize: () =>
      hostW > 0 && hostH > 0 ? { width: hostW, height: hostH } : null,
    getViewport: args.getViewport,
    applyViewport: (vp, phase) => {
      args.applyViewport(vp, phase);
    },
    targetScale: args.targetScale,
    minScale: args.minScale,
    maxScale: args.maxScale,
    worldOrigin: args.worldOrigin,
    durationMs: args.durationMs,
  });
}
