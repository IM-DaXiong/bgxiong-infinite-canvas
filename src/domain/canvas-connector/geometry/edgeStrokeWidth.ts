/**
 * Visible edge thickness (INV-LINK-STROKE-ZOOM-01~02).
 *
 * Screen width caps at the token when zoomed in, shrinks with the canvas
 * below 100%, and never drops below EDGE_STROKE_MIN_SCREEN_PX.
 * Port-floor divisor stays canvasScreenConstantPx; this file only adds the floor.
 */

import { canvasScreenConstantPx } from "../../../utils/canvasScreenConstant";
import { EDGE_STROKE_MIN_SCREEN_PX } from "../visual/tokens";

function positiveScale(scale: number): number {
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

/** Screen px for a screen-space overlay (drag preview). */
export function edgeStrokeScreenPx(tokenPx: number, scale: number): number {
  const s = positiveScale(scale);
  const proportional = canvasScreenConstantPx(tokenPx, s) * s;
  return Math.max(proportional, EDGE_STROKE_MIN_SCREEN_PX);
}

/** World px for an edge drawn inside the scaled canvas SVG. */
export function edgeStrokeWorldPx(tokenPx: number, scale: number): number {
  const s = positiveScale(scale);
  return edgeStrokeScreenPx(tokenPx, s) / s;
}
