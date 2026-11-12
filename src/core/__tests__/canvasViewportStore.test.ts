import { describe, it, expect, vi } from "vitest";
import {
  createCanvasViewportStore,
  syncControlledViewportToStore,
  viewportNearlyEqual,
} from "../canvasViewportStore";

describe("canvasViewportStore", () => {
  it("mutate updates snapshot and refs together", () => {
    const store = createCanvasViewportStore({ panX: 0, panY: 0, scale: 1 });
    store.mutate({ panX: 10, panY: 20, scale: 2 }, "immediate");

    const snap = store.getSnapshot();
    expect(snap).toEqual({ panX: 10, panY: 20, scale: 2 });
    expect(store.panRef.current).toEqual({ x: 10, y: 20 });
    expect(store.scaleRef.current).toBe(2);
  });

  it("subscribe fires on mutate and hydrateExternal", () => {
    const store = createCanvasViewportStore({ panX: 0, panY: 0, scale: 1 });
    const listener = vi.fn();
    store.subscribe(listener);

    store.mutate({ panX: 1, panY: 2, scale: 1.5 }, "pan");
    expect(listener).toHaveBeenCalledTimes(1);

    store.hydrateExternal({ panX: 5, panY: 6, scale: 0.5 }, { hydrateKey: "scope-a" });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.getLastHydrateKey()).toBe("scope-a");
  });

  it("hydrateExternal does not invoke notify handler", () => {
    const store = createCanvasViewportStore({ panX: 0, panY: 0, scale: 1 });
    const notify = vi.fn();
    store.setNotifyHandler(notify);

    store.hydrateExternal({ panX: 3, panY: 4, scale: 2 });
    expect(notify).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toEqual({ panX: 3, panY: 4, scale: 2 });
  });

  it("hydrateExternal silent skips subscriber emit", () => {
    const store = createCanvasViewportStore({ panX: 0, panY: 0, scale: 1 });
    const listener = vi.fn();
    store.subscribe(listener);
    store.hydrateExternal({ panX: 7, panY: 8, scale: 1 }, { silent: true });
    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toEqual({ panX: 7, panY: 8, scale: 1 });
  });

  it("viewportNearlyEqual tolerates float noise", () => {
    expect(
      viewportNearlyEqual(
        { panX: 1.0000001, panY: 2, scale: 1 },
        { panX: 1, panY: 2, scale: 1 },
      ),
    ).toBe(true);
  });

  describe("syncControlledViewportToStore", () => {
    it("hydrates store when controlled viewport differs", () => {
      const store = createCanvasViewportStore({ panX: 0, panY: 0, scale: 1 });
      const listener = vi.fn();
      store.subscribe(listener);
      syncControlledViewportToStore(store, { panX: 100, panY: 200, scale: 1.5 }, null);
      expect(store.getSnapshot()).toEqual({ panX: 100, panY: 200, scale: 1.5 });
      expect(listener).not.toHaveBeenCalled();
    });

    it("skips hydrate when snapshot already matches", () => {
      const store = createCanvasViewportStore({ panX: 10, panY: 20, scale: 1 });
      const listener = vi.fn();
      store.subscribe(listener);
      syncControlledViewportToStore(store, { panX: 10, panY: 20, scale: 1 }, null);
      expect(listener).not.toHaveBeenCalled();
    });

    it("skips when scopeKey is set (store-only mode)", () => {
      const store = createCanvasViewportStore({ panX: 0, panY: 0, scale: 1 });
      syncControlledViewportToStore(store, { panX: 50, panY: 60, scale: 2 }, "segment-canvas");
      expect(store.getSnapshot()).toEqual({ panX: 0, panY: 0, scale: 1 });
    });

    it("skips when controlledViewport is null", () => {
      const store = createCanvasViewportStore({ panX: 0, panY: 0, scale: 1 });
      syncControlledViewportToStore(store, null, null);
      expect(store.getSnapshot()).toEqual({ panX: 0, panY: 0, scale: 1 });
    });
  });
});
