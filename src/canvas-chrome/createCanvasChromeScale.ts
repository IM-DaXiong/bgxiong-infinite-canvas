/**
 * 无限画布瓦片 chrome · scale 上下文工厂（ui/src/infinite-canvas/canvas-chrome/createCanvasChromeScale.ts）
 */
import { canvasScreenPx, canvasViewportInv } from "./math";
import type { CanvasChromeScale } from "./types";

/** 由 InfiniteCanvas renderNode 的 scale 构造 chrome 换算上下文 */
export function createCanvasChromeScale(scale: number): CanvasChromeScale {
  return {
    scale,
    inv: canvasViewportInv(scale),
    sp: (screenPx: number) => canvasScreenPx(screenPx, scale),
  };
}
