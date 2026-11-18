/**
 * INV-CANVAS-WHEEL-SESSION：应用层手势锁（parse 仍可返回 zoom）
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCanvasWheelForPanZoom } from "../canvasWheel";
import {
  CANVAS_WHEEL_SESSION_PENDING_MS,
  createCanvasWheelGestureSession,
  type CanvasWheelSessionApply,
} from "../canvasWheelGestureSession";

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

function consumeFromEv(
  session: ReturnType<typeof createCanvasWheelGestureSession>,
  ev: WheelEvent,
  nowMs: number,
): CanvasWheelSessionApply[] {
  const parsed = parseCanvasWheelForPanZoom(ev, host);
  if (!parsed) return [];
  return session.consume({
    parsed,
    pixelDx: ev.deltaX,
    pixelDy: ev.deltaY,
    deltaMode: ev.deltaMode ?? DOM_DELTA_PIXEL,
    ctrlKey: Boolean(ev.ctrlKey),
    metaKey: Boolean(ev.metaKey),
    nowMs,
  });
}

describe("createCanvasWheelGestureSession", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("isolated 100/120/88 PIXEL zoom commits after PENDING_MS", () => {
    vi.useFakeTimers();
    const deferred: CanvasWheelSessionApply[][] = [];
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: (a) => deferred.push(a),
    });
    for (const dy of [100, 120, 88]) {
      deferred.length = 0;
      const sync = consumeFromEv(session, wheel({ deltaY: dy }), 0);
      expect(sync).toEqual([]);
      expect(parseCanvasWheelForPanZoom(wheel({ deltaY: dy }), host)?.action).toBe("zoom");
      vi.advanceTimersByTime(CANVAS_WHEEL_SESSION_PENDING_MS);
      expect(deferred).toEqual([
        [{ kind: "zoom", zoomDeltaPx: dy, gesture: "zoom_commit" }],
      ]);
    }
    session.dispose();
  });

  it("80 then 12 within window → both lock_pan (trackpad vertical)", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("must not commit pending zoom");
      },
    });
    const first = consumeFromEv(session, wheel({ deltaY: 80 }), 0);
    expect(first).toEqual([]);
    const second = consumeFromEv(session, wheel({ deltaY: 12 }), 10);
    expect(second).toEqual([
      { kind: "pan", dx: 0, dy: 80, gesture: "lock_pan" },
      { kind: "pan", dx: 0, dy: 12, gesture: "lock_pan" },
    ]);
    session.dispose();
  });

  it("H-04: 120 then 240 within window stays zoom", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("unequal standard notches stay sync zoom");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaY: 120 }), 0)).toEqual([]);
    expect(consumeFromEv(session, wheel({ deltaY: 240 }), 10)).toEqual([
      { kind: "zoom", zoomDeltaPx: 120, gesture: "zoom_commit" },
      { kind: "zoom", zoomDeltaPx: 240, gesture: "zoom_commit" },
    ]);
    session.dispose();
  });

  it("deltaX: 1 does not split a 100 then 100 notch pair", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("dx noise must stay zoom");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaY: 100, deltaX: 1 }), 0)).toEqual([]);
    expect(consumeFromEv(session, wheel({ deltaY: 100, deltaX: 1 }), 10)).toEqual([
      { kind: "zoom", zoomDeltaPx: 100, gesture: "zoom_commit" },
      { kind: "zoom", zoomDeltaPx: 100, gesture: "zoom_commit" },
    ]);
    session.dispose();
  });

  it("80 then 100 within window stays lock_pan (not every large dy)", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("non-notch then notch must lock_pan");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaY: 80 }), 0)).toEqual([]);
    expect(consumeFromEv(session, wheel({ deltaY: 100 }), 10)).toEqual([
      { kind: "pan", dx: 0, dy: 80, gesture: "lock_pan" },
      { kind: "pan", dx: 0, dy: 100, gesture: "lock_pan" },
    ]);
    session.dispose();
  });

  it("88 then 150 within window stays lock_pan (nonstandard fast wheel residual)", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("nonstandard pair must lock_pan");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaY: 88 }), 0)).toEqual([]);
    expect(consumeFromEv(session, wheel({ deltaY: 150 }), 10)).toEqual([
      { kind: "pan", dx: 0, dy: 88, gesture: "lock_pan" },
      { kind: "pan", dx: 0, dy: 150, gesture: "lock_pan" },
    ]);
    session.dispose();
  });

  it("H-01: 100 then 100 notch pair within window stays zoom", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("notch pair is sync zoom_commit");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaY: 100 }), 0)).toEqual([]);
    expect(consumeFromEv(session, wheel({ deltaY: 100 }), 10)).toEqual([
      { kind: "zoom", zoomDeltaPx: 100, gesture: "zoom_commit" },
      { kind: "zoom", zoomDeltaPx: 100, gesture: "zoom_commit" },
    ]);
    session.dispose();
  });

  it("dispose drops pending timeout (no late zoom)", () => {
    vi.useFakeTimers();
    const deferred: CanvasWheelSessionApply[][] = [];
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: (a) => deferred.push(a),
    });
    consumeFromEv(session, wheel({ deltaY: 120 }), 0);
    session.dispose();
    vi.advanceTimersByTime(CANVAS_WHEEL_SESSION_PENDING_MS + 50);
    expect(deferred).toEqual([]);
  });

  it("parse pan immediately lock_pan; next large zoom stays pan while locked", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("lock_pan must not pending-zoom");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaX: 8, deltaY: 6 }), 0)).toEqual([
      { kind: "pan", dx: 8, dy: 6, gesture: "lock_pan" },
    ]);
    expect(consumeFromEv(session, wheel({ deltaY: 100 }), 20)).toEqual([
      { kind: "pan", dx: 0, dy: 100, gesture: "lock_pan" },
    ]);
    session.dispose();
  });

  it("LINE mode zoom is immediate (no pending)", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("LINE must be immediate");
      },
    });
    const ev = wheel({ deltaY: 3, deltaMode: DOM_DELTA_LINE });
    expect(consumeFromEv(session, ev, 0)).toEqual([
      { kind: "zoom", zoomDeltaPx: 48, gesture: "zoom_immediate" },
    ]);
    session.dispose();
  });

  it("ctrl + small pixel pinch is zoom_immediate", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("pinch must be immediate");
      },
    });
    const ev = wheel({ deltaY: 10, ctrlKey: true });
    expect(consumeFromEv(session, ev, 0)[0]).toMatchObject({
      kind: "zoom",
      gesture: "zoom_immediate",
    });
    session.dispose();
  });

  it("normalizes host horizontal finger deltas after lock_pan is confirmed", () => {
    const session = createCanvasWheelGestureSession({
      reportsHorizontalWheelGestureDelta: true,
      onDeferredApplies: () => {
        throw new Error("diagonal pan must be immediate");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaX: 18, deltaY: -6 }), 10)).toEqual([
      { kind: "pan", dx: -18, dy: -6, gesture: "lock_pan" },
    ]);
    expect(consumeFromEv(session, wheel({ deltaX: -18, deltaY: 6 }), 20)).toEqual([
      { kind: "pan", dx: 18, dy: 6, gesture: "lock_pan" },
    ]);
    session.dispose();
  });

  it("keeps scroll-signed horizontal deltas when the host does not report finger motion", () => {
    const session = createCanvasWheelGestureSession({
      onDeferredApplies: () => {
        throw new Error("diagonal pan must be immediate");
      },
    });
    expect(consumeFromEv(session, wheel({ deltaX: 18, deltaY: -6 }), 10)).toEqual([
      { kind: "pan", dx: 18, dy: -6, gesture: "lock_pan" },
    ]);
    session.dispose();
  });
});
