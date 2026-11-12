import { describe, expect, it } from "vitest";
import {
  EDGE_STROKE_MIN_SCREEN_PX,
  EDGE_VISIBLE_WIDTH_PX,
  edgeStrokeScreenPx,
  edgeStrokeWorldPx,
} from "../index";

describe("edge stroke zoom (INV-LINK-STROKE-ZOOM)", () => {
  const token = EDGE_VISIBLE_WIDTH_PX;

  it("zoom-in keeps the current screen thickness", () => {
    expect(edgeStrokeScreenPx(token, 2)).toBe(token);
    expect(edgeStrokeWorldPx(token, 2)).toBeCloseTo(token / 2);
    expect(edgeStrokeScreenPx(token, 1)).toBe(token);
    expect(edgeStrokeWorldPx(token, 1)).toBe(token);
  });

  it("zoom-out shrinks until the 0.5px screen floor", () => {
    expect(edgeStrokeScreenPx(token, 0.5)).toBeCloseTo(token * 0.5);
    expect(edgeStrokeWorldPx(token, 0.5)).toBeCloseTo(token);
    expect(edgeStrokeScreenPx(token, 0.1)).toBe(EDGE_STROKE_MIN_SCREEN_PX);
    expect(edgeStrokeWorldPx(token, 0.1)).toBeCloseTo(EDGE_STROKE_MIN_SCREEN_PX / 0.1);
    expect(edgeStrokeScreenPx(token, 0.01)).toBe(EDGE_STROKE_MIN_SCREEN_PX);
    expect(edgeStrokeWorldPx(token, 0.01)).toBeCloseTo(EDGE_STROKE_MIN_SCREEN_PX / 0.01);
  });

  it("treats non-positive and non-finite scale as 100%", () => {
    expect(edgeStrokeWorldPx(token, 0)).toBe(token);
    expect(edgeStrokeWorldPx(token, -2)).toBe(token);
    expect(edgeStrokeWorldPx(token, Number.NaN)).toBe(token);
    expect(edgeStrokeScreenPx(token, Number.POSITIVE_INFINITY)).toBe(token);
  });
});
