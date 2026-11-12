/**
 * Screen-constant CSS lengths under InfiniteCanvas world scale (INV-CANVAS-BUSY-SCREEN-01).
 *
 * Port-floor: zoom-in (>=100%) stays screen-constant; zoom-out shrinks with the canvas.
 * Do not confuse with canvas-chrome `canvasViewportInv` (full inverse at every zoom).
 */

/** max(scale, 1) with non-finite / non-positive scale treated as 1. */
export function canvasScreenConstantDivisor(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0) return 1;
  return Math.max(scale, 1);
}

/** 1 / divisor. Equals 1 when zoomed out (no extra transform). */
export function canvasScreenConstantInv(scale: number): number {
  return 1 / canvasScreenConstantDivisor(scale);
}

/** Screen px → world CSS px using the port-floor divisor. */
export function canvasScreenConstantPx(screenPx: number, scale: number): number {
  return screenPx * canvasScreenConstantInv(scale);
}
