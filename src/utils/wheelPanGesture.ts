/**
 * 模块：无限画布滚轮平移手势（macOS 风格）
 * 职责：触摸板/滚轮平移增量 rAF 合并；手势结束后的短惯性衰减（近似 macOS 双指甩动）。
 * 消费者：`InfiniteCanvas` wheel pan 分支。
 */

export interface WheelPanGestureOptions {
  /** 每帧合并后应用平移增量（屏幕像素，与 panTo 约定一致） */
  onPanDelta: (dx: number, dy: number) => void;
  /** 惯性完全停止时回调（用于 flush 宿主节流通知） */
  onInertiaEnd?: () => void;
  /** 末次 wheel 后启动惯性的空闲毫秒 */
  inertiaIdleMs?: number;
  /** 每帧速度衰减系数（0–1，越大惯性越长） */
  friction?: number;
  /** 低于该速度（px/帧）时停止惯性 */
  minVelocity?: number;
}

export interface WheelPanGesture {
  feedPanDelta: (dx: number, dy: number) => void;
  cancelInertia: () => void;
  dispose: () => void;
}

/**
 * 创建 macOS 风格滚轮平移控制器：合并高频 wheel → rAF；空闲后惯性滑行。
 */
export function createWheelPanGesture(opts: WheelPanGestureOptions): WheelPanGesture {
  const inertiaIdleMs = opts.inertiaIdleMs ?? 48;
  const friction = opts.friction ?? 0.86;
  const minVelocity = opts.minVelocity ?? 0.2;

  let accum = { dx: 0, dy: 0 };
  let rafId: number | null = null;
  let inertiaRafId: number | null = null;
  let velocity = { x: 0, y: 0 };
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelInertia = () => {
    if (inertiaRafId != null) {
      cancelAnimationFrame(inertiaRafId);
      inertiaRafId = null;
    }
    if (idleTimer != null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    velocity = { x: 0, y: 0 };
  };

  const flushAccum = () => {
    rafId = null;
    const { dx, dy } = accum;
    accum = { dx: 0, dy: 0 };
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
    velocity = { x: dx * 0.9, y: dy * 0.9 };
    opts.onPanDelta(dx, dy);
  };

  const runInertia = () => {
    velocity.x *= friction;
    velocity.y *= friction;
    if (Math.hypot(velocity.x, velocity.y) < minVelocity) {
      inertiaRafId = null;
      opts.onInertiaEnd?.();
      return;
    }
    opts.onPanDelta(velocity.x, velocity.y);
    inertiaRafId = requestAnimationFrame(runInertia);
  };

  const scheduleInertia = () => {
    if (idleTimer != null) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      idleTimer = null;
      if (Math.hypot(velocity.x, velocity.y) < minVelocity) return;
      if (inertiaRafId != null) cancelAnimationFrame(inertiaRafId);
      inertiaRafId = requestAnimationFrame(runInertia);
    }, inertiaIdleMs);
  };

  const feedPanDelta = (dx: number, dy: number) => {
    cancelInertia();
    accum.dx += dx;
    accum.dy += dy;
    if (rafId == null) {
      rafId = requestAnimationFrame(flushAccum);
    }
    scheduleInertia();
  };

  const dispose = () => {
    if (rafId != null) cancelAnimationFrame(rafId);
    cancelInertia();
  };

  return { feedPanDelta, cancelInertia, dispose };
}
