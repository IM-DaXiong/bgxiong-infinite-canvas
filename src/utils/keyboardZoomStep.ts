/**
 * Keyboard zoom step helpers (Alt+/-).
 * Same factor as HUD +/- and one wheel notch: CANVAS_ZOOM_STEP_FACTOR.
 */
import { CANVAS_ZOOM_STEP_FACTOR } from "../constants";

export type KeyboardZoomDirection = "in" | "out";

/** Host-local anchor: last pointer when known, else viewport center (HUD +/-). */
export function resolveKeyboardZoomAnchor(args: {
  hostWidth: number;
  hostHeight: number;
  pointerHost: { x: number; y: number } | null;
}): { anchorX: number; anchorY: number } {
  if (args.pointerHost) {
    return { anchorX: args.pointerHost.x, anchorY: args.pointerHost.y };
  }
  return {
    anchorX: args.hostWidth / 2,
    anchorY: args.hostHeight / 2,
  };
}

export function keyboardZoomStepFactor(
  direction: KeyboardZoomDirection,
  stepFactor: number = CANVAS_ZOOM_STEP_FACTOR,
): number {
  return direction === "in" ? stepFactor : 1 / stepFactor;
}
