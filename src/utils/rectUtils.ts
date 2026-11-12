/**
 * Rectangle intersection and utility functions for canvas AABB calculations.
 */
/** 矩形运算工具：相交判定 / 归一化 / AABB */

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** 归一化矩形（确保 left <= right, top <= bottom） */
export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Rect {
  return {
    left: Math.min(x1, x2),
    top: Math.min(y1, y2),
    right: Math.max(x1, x2),
    bottom: Math.max(y1, y2),
  };
}

/** AABB 相交检测 */
export function rectIntersects(a: Rect, b: Rect): boolean {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}

/** 计算矩形宽高 */
export function rectWidth(r: Rect): number {
  return r.right - r.left;
}

export function rectHeight(r: Rect): number {
  return r.bottom - r.top;
}

/** 是否为极小矩形（近似点选） */
export function isPointLike(r: Rect, threshold = 2): boolean {
  return rectWidth(r) < threshold && rectHeight(r) < threshold;
}
