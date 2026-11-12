/**
 * 无限画布瓦片 chrome · 视口反缩放数学（ui/src/infinite-canvas/canvas-chrome/math.ts）
 *
 * world 层 transform scale 下，将期望屏幕像素换算为世界层 CSS 长度。
 */

/** viewport.scale 的反比（scale ≤ 0 时按 1 处理） */
export function canvasViewportInv(scale: number): number {
  return scale > 0 ? 1 / scale : 1;
}

/** 期望屏幕像素 → 世界层 CSS 像素 */
export function canvasScreenPx(screenPx: number, scale: number): number {
  return screenPx * canvasViewportInv(scale);
}

/** 圆角反算（最小 0.25px，避免 scale 极大时趋近 0） */
export function canvasBorderRadiusPx(radiusScreenPx: number, scale: number): number {
  return Math.max(0.25, canvasScreenPx(radiusScreenPx, scale));
}

/** 边框宽度反算（最小 0.5px） */
export function canvasBorderWidthPx(widthScreenPx: number, scale: number): number {
  return Math.max(0.5, canvasScreenPx(widthScreenPx, scale));
}

/** 画布 zoom 补偿字号（世界层 px；保持目标屏幕 px 不低于 floor） */
export function canvasZoomCompensatedFontSize(
  targetScreenPx: number,
  canvasZoom: number,
  floorScreenPx: number,
): number {
  const z = canvasZoom > 0 ? canvasZoom : 1;
  return Math.max(floorScreenPx / z, targetScreenPx / z);
}
