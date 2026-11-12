/**
 * Live tile-resize size tip: format world WxH and clamp a fixed HUD under the pointer.
 */

export function formatCanvasTileResizeSizeLabel(width: number, height: number): string {
  const w = Number.isFinite(width) ? Math.round(width) : 0;
  const h = Number.isFinite(height) ? Math.round(height) : 0;
  return `${w} \u00d7 ${h}`;
}

export const CANVAS_TILE_RESIZE_TIP_OFFSET_X = 16;
export const CANVAS_TILE_RESIZE_TIP_OFFSET_Y = 20;
export const CANVAS_TILE_RESIZE_TIP_FALLBACK_WIDTH = 96;
export const CANVAS_TILE_RESIZE_TIP_FALLBACK_HEIGHT = 28;
const VIEWPORT_PAD = 8;

export function placeCanvasTileResizeSizeTip(args: {
  pointerClientX: number;
  pointerClientY: number;
  viewportWidth: number;
  viewportHeight: number;
  offsetX?: number;
  offsetY?: number;
  tipWidth?: number;
  tipHeight?: number;
}): { left: number; top: number } {
  const ox = args.offsetX ?? CANVAS_TILE_RESIZE_TIP_OFFSET_X;
  const oy = args.offsetY ?? CANVAS_TILE_RESIZE_TIP_OFFSET_Y;
  const tw = Math.max(1, args.tipWidth ?? CANVAS_TILE_RESIZE_TIP_FALLBACK_WIDTH);
  const th = Math.max(1, args.tipHeight ?? CANVAS_TILE_RESIZE_TIP_FALLBACK_HEIGHT);
  const vw = Math.max(0, args.viewportWidth);
  const vh = Math.max(0, args.viewportHeight);

  let left = args.pointerClientX + ox;
  let top = args.pointerClientY + oy;
  if (left + tw > vw - VIEWPORT_PAD) {
    left = args.pointerClientX - ox - tw;
  }
  if (top + th > vh - VIEWPORT_PAD) {
    top = args.pointerClientY - oy - th;
  }
  const maxLeft = Math.max(VIEWPORT_PAD, vw - tw - VIEWPORT_PAD);
  const maxTop = Math.max(VIEWPORT_PAD, vh - th - VIEWPORT_PAD);
  left = Math.min(Math.max(VIEWPORT_PAD, left), maxLeft);
  top = Math.min(Math.max(VIEWPORT_PAD, top), maxTop);
  return { left, top };
}
