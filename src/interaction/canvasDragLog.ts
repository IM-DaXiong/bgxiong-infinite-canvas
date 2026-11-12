/**
 * 拖拽日志工具（K1.3 从 InfiniteCanvas.tsx 抽出）。
 *
 * INV-IC-CORE-11: 日志 grep 前缀 [InfiniteCanvasDrag] 不变。
 */

/** 拖拽位移日志最小间隔（毫秒），避免刷屏 */
export const DRAG_MOVE_LOG_INTERVAL_MS = 80;

export interface DragLogContext {
  seq: number;
  nodeId: string;
  startedAtMs: number;
  lastMoveLogAtMs: number;
  startClient: { x: number; y: number };
}

/**
 * 创建拖拽日志上下文。
 */
export function createDragLogContext(
  seq: number,
  nodeId: string,
  startClientX: number,
  startClientY: number,
): DragLogContext {
  return {
    seq,
    nodeId,
    startedAtMs: Date.now(),
    lastMoveLogAtMs: 0,
    startClient: { x: startClientX, y: startClientY },
  };
}

/**
 * 输出拖拽日志（前缀 [InfiniteCanvasDrag]）。
 * INV-IC-CORE-11: 前缀必须稳定供 grep。
 */
export function logInfiniteCanvasDrag(event: string, data: Record<string, unknown>): void {
  try {
    console.log("[InfiniteCanvasDrag]", event, data);
  } catch {
    /* ignore */
  }
}

/**
 * 节流输出拖拽 move 日志。
 * @returns true 如果日志已输出
 */
export function throttledDragMoveLog(
  ctx: DragLogContext | null,
  event: string,
  data: Record<string, unknown>,
): boolean {
  if (!ctx) return false;
  const now = Date.now();
  if (now - ctx.lastMoveLogAtMs < DRAG_MOVE_LOG_INTERVAL_MS) return false;
  ctx.lastMoveLogAtMs = now;
  logInfiniteCanvasDrag(event, data);
  return true;
}
