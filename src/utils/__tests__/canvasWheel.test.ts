/**
 * canvasWheel 单元测试：macOS 触摸板 vs 机械滚轮分流 + pan 符号黄金契约
 * INV-CANVAS-WHEEL-PAN-01~02：双指往哪划，节点往哪走；同号透传 + panTo(p-d) = 中键同向
 */
import { describe, expect, it } from "vitest";
import {
  isLikelyMouseWheelPixelStep,
  isLikelyMouseWheelVerticalScroll,
  mapWheelRawToPanDelta,
  parseCanvasWheelForPanZoom,
} from "../canvasWheel";

const host = { clientWidth: 800, clientHeight: 600 };

const DOM_DELTA_PIXEL = 0;
const DOM_DELTA_LINE = 1;

function wheel(partial: Partial<WheelEvent> & { deltaX?: number; deltaY?: number }): WheelEvent {
  return {
    deltaX: 0,
    deltaY: 0,
    deltaMode: DOM_DELTA_PIXEL,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...partial,
  } as WheelEvent;
}

/** 与 wheelZoomCoalescer 一致：panTo(p - d) */
function netPanDelta(parsedDx: number, parsedDy: number): { dPanX: number; dPanY: number } {
  return { dPanX: -parsedDx, dPanY: -parsedDy };
}

describe("mapWheelRawToPanDelta", () => {
  it("INV-CANVAS-WHEEL-PAN-02: same-sign pass-through (match middle-button push-paper)", () => {
    expect(mapWheelRawToPanDelta(8, 6)).toEqual({ dx: 8, dy: 6 });
    expect(mapWheelRawToPanDelta(-12, 0)).toEqual({ dx: -12, dy: 0 });
    expect(mapWheelRawToPanDelta(0, 30)).toEqual({ dx: 0, dy: 30 });
  });

  it("panTo(p-d) net effect is negate of raw on both axes (symmetric)", () => {
    const { dx, dy } = mapWheelRawToPanDelta(8, 6);
    expect(netPanDelta(dx, dy)).toEqual({ dPanX: -8, dPanY: -6 });
  });
});

describe("parseCanvasWheelForPanZoom", () => {
  it("touchpad small pixel steps → pan", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 12 }), host);
    expect(r).toEqual({ action: "pan", dx: 0, dy: 12 });
  });

  it("touchpad diagonal → pan (same-sign dx/dy for panTo convention)", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaX: 8, deltaY: 6 }), host);
    expect(r).toEqual({ action: "pan", dx: 8, dy: 6 });
    if (r?.action === "pan") {
      expect(netPanDelta(r.dx, r.dy)).toEqual({ dPanX: -8, dPanY: -6 });
    }
  });

  it("touchpad horizontal-only → pan with same-sign dx (forbid -rawDx)", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaX: 12, deltaY: 0 }), host);
    expect(r).toEqual({ action: "pan", dx: 12, dy: 0 });
  });

  it("ctrl + mouse notch → horizontal pan (dy mapped to dx)", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 120, ctrlKey: true }), host);
    expect(r).toEqual({ action: "pan", dx: 120, dy: 0 });
  });

  it("alt + mouse notch → vertical pan axis-locked", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 120, altKey: true }), host);
    expect(r).toEqual({ action: "pan", dx: 0, dy: 120 });
  });

  it("ctrl+alt + mouse notch → horizontal wins (ctrl before alt)", () => {
    const r = parseCanvasWheelForPanZoom(
      wheel({ deltaY: 120, ctrlKey: true, altKey: true }),
      host,
    );
    expect(r).toEqual({ action: "pan", dx: 120, dy: 0 });
  });

  it("ctrl + small pixel step → pinch zoom (not mouse)", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 10, ctrlKey: true }), host);
    expect(r?.action).toBe("zoom");
  });

  it("line mode vertical → zoom", () => {
    const r = parseCanvasWheelForPanZoom(
      wheel({ deltaY: 3, deltaMode: DOM_DELTA_LINE }),
      host,
    );
    expect(r?.action).toBe("zoom");
  });

  it("pixel step near 120 → zoom (mouse on WebView2)", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 120 }), host);
    expect(r?.action).toBe("zoom");
  });

  it("pixel fast vertical 88/150/250 → zoom (WebView2 fast mouse wheel)", () => {
    for (const dy of [88, 150, 250]) {
      const r = parseCanvasWheelForPanZoom(wheel({ deltaY: dy }), host);
      expect(r?.action).toBe("zoom");
    }
  });

  it("pixel vertical under 48 → pan (touchpad micro step)", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 30 }), host);
    expect(r).toEqual({ action: "pan", dx: 0, dy: 30 });
  });

  it("mouse notch with deltaX: 1 stays zoom (tile compositor noise)", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 120, deltaX: 1 }), host);
    expect(r?.action).toBe("zoom");
  });

  it("ctrl + mouse notch with deltaX: 1 stays horizontal pan", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 120, deltaX: 1, ctrlKey: true }), host);
    expect(r).toEqual({ action: "pan", dx: 120, dy: 0 });
  });

  it("alt + mouse notch with deltaX: 1 stays vertical pan", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 120, deltaX: 1, altKey: true }), host);
    expect(r).toEqual({ action: "pan", dx: 0, dy: 120 });
  });

  it("dx beyond 2px noise with a large dy stays pan", () => {
    const r = parseCanvasWheelForPanZoom(wheel({ deltaY: 200, deltaX: 16 }), host);
    expect(r?.action).toBe("pan");
  });
});

describe("isLikelyMouseWheelVerticalScroll", () => {
  it("vertical PIXEL |dy|>=48 → mouse zoom", () => {
    expect(isLikelyMouseWheelVerticalScroll(wheel({ deltaY: 88 }), 0, 88)).toBe(true);
    expect(isLikelyMouseWheelVerticalScroll(wheel({ deltaY: 150 }), 0, 150)).toBe(true);
  });

  it("diagonal or small step → not mouse vertical zoom", () => {
    expect(isLikelyMouseWheelVerticalScroll(wheel({ deltaX: 8, deltaY: 6 }), 8, 6)).toBe(false);
    expect(isLikelyMouseWheelVerticalScroll(wheel({ deltaY: 12 }), 0, 12)).toBe(false);
  });
});

describe("isLikelyMouseWheelPixelStep", () => {
  it("recognizes standard notches", () => {
    expect(isLikelyMouseWheelPixelStep(120)).toBe(true);
    expect(isLikelyMouseWheelPixelStep(-100)).toBe(true);
  });

  it("rejects trackpad-like values", () => {
    expect(isLikelyMouseWheelPixelStep(15)).toBe(false);
    expect(isLikelyMouseWheelPixelStep(88)).toBe(false);
  });
});
