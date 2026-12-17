import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCanvasLinkGesture } from "../useCanvasLinkGesture";
import type { PublishedNodeBodyPorts } from "../../interaction/resolveNodeBodyInputPort";

function makeNodeEl(nodeId: string): HTMLDivElement {
  const el = document.createElement("div");
  el.setAttribute("data-canvas-node", "");
  el.setAttribute("data-node-id", nodeId);
  return el;
}

describe("useCanvasLinkGesture cluster hoverNodeId & detachedToNodeId", () => {
  const originalElementFromPoint = document.elementFromPoint;

  afterEach(() => {
    document.elementFromPoint = originalElementFromPoint;
  });

  it("publishes hoverNodeId for spare and atCapacity connectable nodes, excludes self and non-accepting nodes, and tracks detach target", () => {
    const layouts: Record<string, PublishedNodeBodyPorts> = {
      src: { acceptsInput: true, visibleCount: 4, maxPorts: "unbounded" },
      spare: { acceptsInput: true, visibleCount: 4, maxPorts: "unbounded" },
      full: { acceptsInput: true, visibleCount: 3, maxPorts: 3 },
      readonly: { acceptsInput: false, visibleCount: 0, maxPorts: 0 },
    };

    const edges = [
      { id: "e1", fromNodeId: "src", toNodeId: "full", toPortIndex: 0 },
      { id: "e2", fromNodeId: "other", toNodeId: "full", toPortIndex: 1 },
      { id: "e3", fromNodeId: "other2", toNodeId: "full", toPortIndex: 2 },
    ];

    const rootRef = { current: document.createElement("div") };
    const { result } = renderHook(() =>
      useCanvasLinkGesture({
        edges,
        adapter: {
          onConnect: vi.fn(),
          onDisconnect: vi.fn(),
          resolveBodyPortLayout: (id) => layouts[id] ?? null,
        },
        interaction: {
          rootRef,
          viewport: { panX: 0, panY: 0, scale: 1 },
          screenToWorld: (x, y) => ({ x, y }),
          getWorldTransform: () => ({ offsetX: 0, offsetY: 0 }),
        },
      }),
    );

    const nodes = {
      src: makeNodeEl("src"),
      spare: makeNodeEl("spare"),
      full: makeNodeEl("full"),
      readonly: makeNodeEl("readonly"),
    };
    let hitEl: Element | null = null;
    document.elementFromPoint = vi.fn(() => hitEl);

    const fakeTarget = document.createElement("button");
    fakeTarget.setPointerCapture = vi.fn();

    // Start dragging from src output
    act(() => {
      result.current.handleOutputPortPointerDown(
        {
          button: 0,
          pointerId: 1,
          clientX: 10,
          clientY: 10,
          currentTarget: fakeTarget,
          preventDefault: vi.fn(),
          stopPropagation: vi.fn(),
        } as unknown as React.PointerEvent,
        "src",
      );
    });

    // Hover over spare target node body -> hoverNodeId = "spare"
    hitEl = nodes.spare;
    act(() => {
      document.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 50, clientY: 50 }));
    });
    expect(result.current.portVisualStore.getSnapshot().hoverNodeId).toBe("spare");

    // Hover over atCapacity target node body -> still expands (hoverNodeId = "full") so user can swap/replace
    hitEl = nodes.full;
    act(() => {
      document.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 80, clientY: 80 }));
    });
    expect(result.current.portVisualStore.getSnapshot().hoverNodeId).toBe("full");

    // Hover over self -> excluded
    hitEl = nodes.src;
    act(() => {
      document.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 20, clientY: 20 }));
    });
    expect(result.current.portVisualStore.getSnapshot().hoverNodeId).toBeNull();

    // Hover over non-accepting node -> excluded
    hitEl = nodes.readonly;
    act(() => {
      document.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 90, clientY: 90 }));
    });
    expect(result.current.portVisualStore.getSnapshot().hoverNodeId).toBeNull();

    // Release clears hoverNodeId
    hitEl = null;
    act(() => {
      document.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, clientX: 120, clientY: 120 }));
    });
    expect(result.current.portVisualStore.getSnapshot().hoverNodeId).toBeNull();

    // Detach an occupied input port on "full" -> detachedToNodeId = "full" once moved past threshold
    act(() => {
      result.current.handleOccupiedInputPortPointerDown(
        {
          button: 0,
          pointerId: 2,
          clientX: 10,
          clientY: 10,
          currentTarget: fakeTarget,
          preventDefault: vi.fn(),
          stopPropagation: vi.fn(),
        } as unknown as React.PointerEvent,
        edges[0]!,
      );
    });
    act(() => {
      document.dispatchEvent(new PointerEvent("pointermove", { pointerId: 2, clientX: 30, clientY: 10 }));
    });
    expect(result.current.portVisualStore.getSnapshot().detachedToNodeId).toBe("full");

    act(() => {
      document.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2, clientX: 30, clientY: 10 }));
    });
    expect(result.current.portVisualStore.getSnapshot().detachedToNodeId).toBeNull();
  });
});
