import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InfiniteCanvas } from "./InfiniteCanvas";
import { CONTENT_BOUNDS_PADDING } from "./constants";
import { setCanvasHostServices } from "./core/hostServices";
import { flashCanvasNode } from "./canvas-chrome/flashCanvasNode";
import CanvasNodeCard from "./components/canvas/CanvasNodeShell";
import type { CanvasViewport } from "./types";
import { screenToWorld, worldToScreen } from "./utils/canvasMath";

const nodes = [
  { id: "left", x: -100_000, y: 100, width: 120, height: 90, data: null },
  { id: "right", x: 80_000, y: 200, width: 500, height: 140, data: null },
  { id: "top", x: 100, y: -35_000, width: 100, height: 200, data: null },
  { id: "bottom", x: -50, y: 30_000, width: 120, height: 1_200, data: null },
];

describe("InfiniteCanvas fit all nodes", () => {
  let fit: () => void;
  let zoomTo100: () => void;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    vi.stubGlobal("ResizeObserver", class {
      observe() {}
      disconnect() {}
    });
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    setCanvasHostServices({
      registerCanvasFitAllNodesHandler: (_id, handler) => { fit = handler; return () => {}; },
      registerCanvasZoomTo100Handler: (_id, handler) => { zoomTo100 = handler; return () => {}; },
    });
  });

  afterEach(() => {
    cleanup();
    setCanvasHostServices({});
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("leaves the locate animation independent of pointer hover", () => {
    const { container } = render(<InfiniteCanvas edges={[]} nodes={[{ ...nodes[0]!, x: 0, y: 0 }]} renderNode={() => null} />);
    const node = container.querySelector<HTMLElement>("[data-canvas-node][data-node-id=left]")!;
    fireEvent.pointerOver(node, { pointerType: "mouse" });
    expect(node.hasAttribute("data-canvas-hover-highlight")).toBe(true);
    expect(node.querySelector(".canvas-node-locate-flash")).toBeNull();
    flashCanvasNode(node, 2);
    const locate = node.querySelector<HTMLElement>(".canvas-node-locate-flash")!;
    expect(locate.style.getPropertyValue("--canvas-node-highlight-scale")).toBe("2");
    fireEvent.pointerOut(node, { pointerType: "mouse" });
    fireEvent.pointerOver(node, { pointerType: "mouse" });
    expect(node.querySelectorAll(".canvas-node-locate-flash")).toHaveLength(1);
    expect(node.querySelector(".canvas-node-locate-flash")).toBe(locate);
    fireEvent.animationEnd(locate);
    expect(node.querySelector(".canvas-node-locate-flash")).toBeNull();
  });

  it.each(["image", "video", "audio"] as const)("matches the selected %s outline to the left rail", (kind) => {
    const props = { kind, kindLabel: kind, title: "Reference", children: <div data-preview /> };
    const { container, rerender } = render(<CanvasNodeCard {...props} isSelected={false} />);
    const card = container.firstElementChild as HTMLElement;
    expect(card.style.borderLeftWidth).toBe("3px");
    expect(card.style.borderRightWidth).toBe("1px");
    expect(card.querySelector("[data-canvas-selected-outline]")).toBeNull();
    const body = card.querySelector("[data-preview]")?.parentElement;
    expect(body?.style.padding).toBe(kind === "audio" ? "8px 10px" : "0px");
    rerender(<CanvasNodeCard {...props} isSelected />);
    const outline = card.querySelector<HTMLElement>("[data-canvas-selected-outline]");
    expect(outline?.style.borderWidth).toBe("2px 2px 2px 0px");
    expect(card.style.borderLeftWidth).toBe("3px");
    expect(card.style.borderRightWidth).toBe("1px");
  });

  it("animates all four outer edges into the host and commits once below the manual zoom floor", () => {
    const change = vi.fn();
    const { container } = render(<InfiniteCanvas edges={[]} nodes={nodes} minScale={0.01} zoomHudFocusCanvasId="canvas"
      viewportScopeKey="project" onViewportChange={change} renderNode={() => null} />);
    change.mockClear();

    act(() => {
      fit();
      vi.advanceTimersByTime(96);
    });
    expect(change).not.toHaveBeenCalled();
    const world = [...container.querySelectorAll<HTMLDivElement>("div")].find((element) => element.style.transform.startsWith("translate("));
    expect(world?.style.transform).toMatch(/scale\(0\./);

    act(() => vi.advanceTimersByTime(250));
    expect(change).toHaveBeenCalledExactlyOnceWith(expect.anything(), { source: "user", kind: "command", phase: "commit" });
    const view: CanvasViewport = change.mock.calls[0]![0];
    expect(view.scale).toBeCloseTo((800 - 96) / 180_500, 9);
    const origin = { x: nodes[0]!.x - CONTENT_BOUNDS_PADDING, y: nodes[2]!.y - CONTENT_BOUNDS_PADDING };
    const topLeft = worldToScreen(-100_000, -35_000, view, origin);
    const bottomRight = worldToScreen(80_500, 31_200, view, origin);
    expect(topLeft.x).toBeCloseTo(48);
    expect(bottomRight.x).toBeCloseTo(752);
    expect(topLeft.y).toBeGreaterThanOrEqual(48);
    expect(bottomRight.y).toBeLessThanOrEqual(552);
    expect(topLeft.y + bottomRight.y).toBeCloseTo(600);

    act(() => {
      zoomTo100();
      vi.advanceTimersByTime(320);
    });
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ scale: 1 }),
      { source: "user", kind: "command", phase: "commit" });
  });

  it("centers the exact pointer location from the rendered geometry when the canvas shifts under the mouse", () => {
    const change = vi.fn();
    const { container } = render(<InfiniteCanvas edges={[]} nodes={nodes} zoomHudFocusCanvasId="canvas"
      viewportScopeKey="project" onViewportChange={change} renderNode={() => null} />);
    act(() => {
      fit();
      vi.advanceTimersByTime(320);
    });
    const overview: CanvasViewport = change.mock.lastCall![0];
    const origin = { x: nodes[0]!.x - CONTENT_BOUNDS_PADDING, y: nodes[2]!.y - CONTENT_BOUNDS_PADDING };
    const hovered = { x: 80_360, y: 232 };
    const host = container.querySelector("[data-ic-canvas-root]")!;
    const world = container.querySelector<HTMLElement>("[data-ic-world-layer]")!;
    const bounds = vi.spyOn(host, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 800, 600));
    const shiftedHost = new DOMRect(40, 60, 800, 600);
    const mouse = worldToScreen(hovered.x, hovered.y, overview, origin);
    world.addEventListener("pointermove", (event) => event.stopPropagation());
    fireEvent.pointerMove(world, { clientX: shiftedHost.left + mouse.x, clientY: shiftedHost.top + mouse.y });
    bounds.mockReturnValue(shiftedHost);
    const worldTopLeft = worldToScreen(origin.x, origin.y, overview, origin);
    vi.spyOn(world, "getBoundingClientRect").mockReturnValue(new DOMRect(
      shiftedHost.left + worldTopLeft.x,
      shiftedHost.top + worldTopLeft.y,
      Number.parseFloat(world.style.width) * overview.scale,
      Number.parseFloat(world.style.height) * overview.scale,
    ));

    change.mockClear();
    act(() => {
      zoomTo100();
      vi.advanceTimersByTime(320);
    });
    expect(change).toHaveBeenCalledOnce();
    const view: CanvasViewport = change.mock.calls[0]![0];
    expect(view.scale).toBe(1);
    const centered = worldToScreen(hovered.x, hovered.y, view, origin);
    expect(centered.x).toBeCloseTo(400);
    expect(centered.y).toBeCloseTo(300);
  });

  it("returns the percentage button to 100% around the current viewport center", () => {
    const change = vi.fn();
    const node = { id: "only", x: 0, y: 0, width: 200, height: 100, data: null };
    const initial = { panX: 40, panY: 20, scale: 4 };
    const { container } = render(<InfiniteCanvas edges={[]} nodes={[node]} initialViewport={initial}
      zoomHudFocusCanvasId="canvas" viewportScopeKey="project" onViewportChange={change} renderNode={() => null} />);
    const origin = { x: node.x - CONTENT_BOUNDS_PADDING, y: node.y - CONTENT_BOUNDS_PADDING };
    const hostRect = new DOMRect(0, 0, 800, 600);
    const centerWorld = screenToWorld(400, 300, hostRect, 0, 0, initial, origin);
    const nodeCenter = { x: node.x + node.width / 2, y: node.y + node.height / 2 };
    const host = container.querySelector<HTMLElement>("[data-ic-canvas-root]")!;
    const world = container.querySelector<HTMLElement>("[data-ic-world-layer]")!;
    expect(Number.parseFloat(getComputedStyle(world).width)).toBeGreaterThan(0);
    vi.spyOn(host, "getBoundingClientRect").mockReturnValue(hostRect);
    const worldTopLeft = worldToScreen(origin.x, origin.y, initial, origin);
    vi.spyOn(world, "getBoundingClientRect").mockReturnValue(new DOMRect(
      worldTopLeft.x,
      worldTopLeft.y,
      Number.parseFloat(world.style.width) * initial.scale,
      Number.parseFloat(world.style.height) * initial.scale,
    ));
    const button = container.querySelector<HTMLButtonElement>("[data-canvas-zoom-hud] button[title='100%']")!;
    expect(button.textContent).toBe("400%");
    change.mockClear();
    act(() => {
      fireEvent.click(button, { clientX: 760, clientY: 24 });
      vi.advanceTimersByTime(320);
    });
    expect(change).toHaveBeenCalledOnce();
    const view: CanvasViewport = change.mock.calls[0]![0];
    expect(view.scale).toBe(1);
    const centered = worldToScreen(centerWorld.x, centerWorld.y, view, origin);
    expect(centered.x).toBeCloseTo(400);
    expect(centered.y).toBeCloseTo(300);
    const nodeOnScreen = worldToScreen(nodeCenter.x, nodeCenter.y, view, origin);
    expect(Math.hypot(nodeOnScreen.x - 400, nodeOnScreen.y - 300)).toBeGreaterThan(1);
  });

  it("ignores an empty canvas and discards the animation when the viewport scope changes", () => {
    const change = vi.fn();
    const props = { zoomHudFocusCanvasId: "canvas", onViewportChange: change, renderNode: () => null };
    const { rerender } = render(<InfiniteCanvas edges={[]} {...props} nodes={[]} viewportScopeKey="empty" />);
    act(() => {
      fit();
      vi.advanceTimersByTime(320);
    });
    expect(change).not.toHaveBeenCalled();

    rerender(<InfiniteCanvas edges={[]} {...props} nodes={nodes} viewportScopeKey="first" />);
    change.mockClear();
    act(() => {
      fit();
      vi.advanceTimersByTime(96);
    });
    rerender(<InfiniteCanvas edges={[]} {...props} nodes={nodes} viewportScopeKey="second" />);
    act(() => vi.advanceTimersByTime(320));
    expect(change.mock.calls.some(([, meta]) => meta?.phase === "commit")).toBe(false);
  });
});
