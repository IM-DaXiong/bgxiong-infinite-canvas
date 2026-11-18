/**
 * INV-CANVAS-WHEEL-SESSION-01~07：PIXEL 无修饰 zoom/pan 的应用层手势锁。
 * parseCanvasWheelForPanZoom 只分类；本模块决定何时 feedZoom / feedPan。
 * 禁止把 48 阈值改成「一律 pan」；禁止用 pan 序列猜 pinch。
 */
import {
  isLikelyMouseWheelPixelStep,
  isWheelDeltaXNoise,
  mapWheelRawToPanDelta,
  type ParsedCanvasWheelAction,
} from "./canvasWheel";

export const CANVAS_WHEEL_SESSION_PENDING_MS = 32;
export const CANVAS_WHEEL_SESSION_LOCK_IDLE_MS = 80;
/** lock_pan 期间宿主 ZoomFactor 微扰（双指间距漂移）才 skip */
export const HOST_PINCH_PAN_NOISE = 0.02;

const DOM_DELTA_PIXEL = 0;

export type CanvasWheelSessionGesture =
  | "pending_zoom"
  | "lock_pan"
  | "zoom_commit"
  | "zoom_immediate";

export type CanvasWheelSessionApply =
  | { kind: "zoom"; zoomDeltaPx: number; gesture: "zoom_commit" | "zoom_immediate" }
  | { kind: "pan"; dx: number; dy: number; gesture: "lock_pan" };

export interface CanvasWheelSessionConsumeInput {
  parsed: ParsedCanvasWheelAction;
  pixelDx: number;
  pixelDy: number;
  deltaMode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  nowMs: number;
}

export interface CanvasWheelGestureSession {
  consume: (input: CanvasWheelSessionConsumeInput) => CanvasWheelSessionApply[];
  dispose: () => void;
  isPanLocked: (nowMs: number) => boolean;
}

export interface CanvasWheelGestureSessionOptions {
  onDeferredApplies: (applies: CanvasWheelSessionApply[]) => void;
  reportsHorizontalWheelGestureDelta?: boolean;
  setTimeoutFn?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeoutFn?: (id: ReturnType<typeof setTimeout>) => void;
}

interface PendingZoom {
  zoomDeltaPx: number;
  pixelDx: number;
  pixelDy: number;
}

/** INV-CANVAS-WHEEL-SESSION-09：标准齿距对可幅度不同；横轴只认 isWheelDeltaXNoise。 */
function isNotchPair(a: PendingZoom, pixelDx: number, pixelDy: number): boolean {
  if (!isWheelDeltaXNoise(a.pixelDx) || !isWheelDeltaXNoise(pixelDx)) return false;
  if (!isLikelyMouseWheelPixelStep(a.pixelDy)) return false;
  if (!isLikelyMouseWheelPixelStep(pixelDy)) return false;
  return true;
}

/**
 * PIXEL 无修饰的 zoom 先 pending；窗内第二帧默认 lock_pan（触摸板纵滑）。
 * 标准齿距对保持 zoom（含不等幅与 2px 内 dx 噪声）。非标准第二帧仍 lock_pan。
 */
export function createCanvasWheelGestureSession(
  opts: CanvasWheelGestureSessionOptions,
): CanvasWheelGestureSession {
  const setTimeoutFn = opts.setTimeoutFn ?? setTimeout;
  const clearTimeoutFn = opts.clearTimeoutFn ?? clearTimeout;

  let pending: PendingZoom | null = null;
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
  let lockUntilMs = 0;

  const clearPendingTimer = () => {
    if (pendingTimer != null) {
      clearTimeoutFn(pendingTimer);
      pendingTimer = null;
    }
  };

  const dispose = () => {
    clearPendingTimer();
    pending = null;
  };

  const armPending = (p: PendingZoom) => {
    clearPendingTimer();
    pending = p;
    pendingTimer = setTimeoutFn(() => {
      pendingTimer = null;
      const held = pending;
      pending = null;
      if (!held) return;
      opts.onDeferredApplies([
        { kind: "zoom", zoomDeltaPx: held.zoomDeltaPx, gesture: "zoom_commit" },
      ]);
    }, CANVAS_WHEEL_SESSION_PENDING_MS);
  };

  const applyLockPan = (nowMs: number, pixelDx: number, pixelDy: number): CanvasWheelSessionApply => {
    lockUntilMs = nowMs + CANVAS_WHEEL_SESSION_LOCK_IDLE_MS;
    // The coalescer consumes scroll deltas. Normalize the host's horizontal
    // gesture delta only for pixel events classified as pan, before inertia.
    const scrollDx = opts.reportsHorizontalWheelGestureDelta ? -pixelDx : pixelDx;
    const { dx, dy } = mapWheelRawToPanDelta(scrollDx, pixelDy);
    return { kind: "pan", dx, dy, gesture: "lock_pan" };
  };

  const consume = (input: CanvasWheelSessionConsumeInput): CanvasWheelSessionApply[] => {
    const { parsed, pixelDx, pixelDy, deltaMode, ctrlKey, metaKey, nowMs } = input;
    const modified = ctrlKey || metaKey;
    const pixelUnmodified = deltaMode === DOM_DELTA_PIXEL && !modified;

    if (pending && pixelUnmodified) {
      const held = pending;
      pending = null;
      clearPendingTimer();
      if (parsed.action === "zoom" && isNotchPair(held, pixelDx, pixelDy)) {
        return [
          { kind: "zoom", zoomDeltaPx: held.zoomDeltaPx, gesture: "zoom_commit" },
          { kind: "zoom", zoomDeltaPx: parsed.zoomDeltaPx, gesture: "zoom_commit" },
        ];
      }
      const out: CanvasWheelSessionApply[] = [applyLockPan(nowMs, held.pixelDx, held.pixelDy)];
      if (parsed.action === "pan") {
        out.push(applyLockPan(nowMs, parsed.dx, parsed.dy));
      } else {
        out.push(applyLockPan(nowMs, pixelDx, pixelDy));
      }
      return out;
    }

    if (pending && !pixelUnmodified) {
      const held = pending;
      pending = null;
      clearPendingTimer();
      const flushed: CanvasWheelSessionApply[] = [
        { kind: "zoom", zoomDeltaPx: held.zoomDeltaPx, gesture: "zoom_commit" },
      ];
      if (parsed.action === "zoom") {
        flushed.push({ kind: "zoom", zoomDeltaPx: parsed.zoomDeltaPx, gesture: "zoom_immediate" });
      } else {
        flushed.push({ kind: "pan", dx: parsed.dx, dy: parsed.dy, gesture: "lock_pan" });
        lockUntilMs = nowMs + CANVAS_WHEEL_SESSION_LOCK_IDLE_MS;
      }
      return flushed;
    }

    if (pixelUnmodified && nowMs < lockUntilMs) {
      if (parsed.action === "pan") {
        return [applyLockPan(nowMs, parsed.dx, parsed.dy)];
      }
      return [applyLockPan(nowMs, pixelDx, pixelDy)];
    }

    if (!pixelUnmodified) {
      if (parsed.action === "zoom") {
        return [{ kind: "zoom", zoomDeltaPx: parsed.zoomDeltaPx, gesture: "zoom_immediate" }];
      }
      lockUntilMs = nowMs + CANVAS_WHEEL_SESSION_LOCK_IDLE_MS;
      return [{ kind: "pan", dx: parsed.dx, dy: parsed.dy, gesture: "lock_pan" }];
    }

    if (parsed.action === "pan") {
      return [applyLockPan(nowMs, parsed.dx, parsed.dy)];
    }

    armPending({ zoomDeltaPx: parsed.zoomDeltaPx, pixelDx, pixelDy });
    return [];
  };

  return {
    consume,
    dispose,
    isPanLocked: (nowMs) => nowMs < lockUntilMs,
  };
}
