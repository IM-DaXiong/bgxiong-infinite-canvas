import { describe, expect, it } from "vitest";
import { CANVAS_ZOOM_STEP_FACTOR } from "../../constants";
import {
  keyboardZoomStepFactor,
  resolveKeyboardZoomAnchor,
} from "../keyboardZoomStep";

describe("resolveKeyboardZoomAnchor", () => {
  it("uses pointer host coords when known", () => {
    expect(
      resolveKeyboardZoomAnchor({
        hostWidth: 800,
        hostHeight: 600,
        pointerHost: { x: 120, y: 80 },
      }),
    ).toEqual({ anchorX: 120, anchorY: 80 });
  });

  it("falls back to viewport center when pointer is unknown", () => {
    expect(
      resolveKeyboardZoomAnchor({
        hostWidth: 800,
        hostHeight: 600,
        pointerHost: null,
      }),
    ).toEqual({ anchorX: 400, anchorY: 300 });
  });
});

describe("keyboardZoomStepFactor", () => {
  it("zooms in by CANVAS_ZOOM_STEP_FACTOR and out by its reciprocal", () => {
    expect(keyboardZoomStepFactor("in")).toBe(CANVAS_ZOOM_STEP_FACTOR);
    expect(keyboardZoomStepFactor("out")).toBe(1 / CANVAS_ZOOM_STEP_FACTOR);
  });
});
