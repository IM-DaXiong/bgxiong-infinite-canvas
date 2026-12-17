import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CanvasNodeInputPorts } from "../CanvasNodeInputPorts";
import {
  createPortVisualStore,
  DATA_ATTR_INPUT_PORT,
  DATA_ATTR_PORT_INDEX,
  INPUT_PORT_CLUSTER_LEAVE_DELAY_MS,
  INPUT_PORT_CLUSTER_MIN_COUNT,
} from "../../../domain/canvas-connector/index";

afterEach(() => {
  vi.useRealTimers();
});

const baseProps = {
  nodeId: "node-target",
  nodeWidth: 240,
  nodeHeight: 180,
  portReferenceMinDimensionPx: 180,
  viewportScale: 1,
  portSizingMode: "screenConstant" as const,
  visual: { disabled: false },
  onPortPointerDown: vi.fn(),
  onPortClick: vi.fn(),
};

describe("CanvasNodeInputPorts idle clustering & on-demand expansion", () => {
  it("keeps 1 and 2 ports uncollapsed with single-ring visual", () => {
    for (const count of [1, 2]) {
      const { container, unmount } = render(
        <CanvasNodeInputPorts
          {...baseProps}
          visibleCount={count}
          occupiedPortIndices={new Set([0])}
        />,
      );
      const root = container.querySelector("[data-canvas-input-port-cluster]");
      expect(root?.getAttribute("data-canvas-input-port-cluster")).toBe("single");
      expect(container.querySelector("[data-canvas-input-port-cluster-trigger]")).toBeNull();

      const buttons = container.querySelectorAll(`[${DATA_ATTR_INPUT_PORT}="true"]`);
      expect(buttons).toHaveLength(count);
      for (let i = 0; i < count; i += 1) {
        expect(buttons[i]!.getAttribute(DATA_ATTR_PORT_INDEX)).toBe(String(i));
        expect(buttons[i]!.querySelectorAll('[data-canvas-input-port-ring="single"]')).toHaveLength(1);
      }
      unmount();
    }
  });

  it("collapses >2 ports (3 and 12) when idle into a 3-ring cluster while preserving port DOM order", () => {
    expect(INPUT_PORT_CLUSTER_MIN_COUNT).toBe(3);

    const { container } = render(
      <CanvasNodeInputPorts
        {...baseProps}
        visibleCount={12}
        occupiedPortIndices={new Set([0, 1, 2, 3, 4])}
      />,
    );

    const root = container.querySelector("[data-canvas-input-port-cluster]");
    expect(root?.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");

    const trigger = container.querySelector<HTMLElement>("[data-canvas-input-port-cluster-trigger]");
    expect(trigger).not.toBeNull();
    expect(trigger?.style.opacity).toBe("1");
    expect(trigger?.style.pointerEvents).toBe("auto");
    expect(trigger?.querySelectorAll('[data-canvas-input-port-ring^="cluster-"]')).toHaveLength(3);

    const buttons = container.querySelectorAll<HTMLButtonElement>(`[${DATA_ATTR_INPUT_PORT}="true"]`);
    expect(buttons).toHaveLength(12);
    buttons.forEach((btn, idx) => {
      expect(btn.getAttribute(DATA_ATTR_PORT_INDEX)).toBe(String(idx));
      expect(btn.style.opacity).toBe("0");
      expect(btn.style.pointerEvents).toBe("none");
      expect(parseFloat(btn.style.top) + parseFloat(btn.style.height) / 2).toBe(90);
    });
  });

  it("anchors collapsed cluster center inside short node height even with 15 ports (H01)", () => {
    const { container } = render(
      <CanvasNodeInputPorts
        {...baseProps}
        nodeHeight={120}
        visibleCount={15}
        occupiedPortIndices={new Set([0, 1, 2])}
      />,
    );
    const trigger = container.querySelector<HTMLElement>("[data-canvas-input-port-cluster-trigger]")!;
    const top = parseFloat(trigger.style.top);
    const height = parseFloat(trigger.style.height);
    const centerY = top + height / 2;
    expect(centerY).toBeCloseTo(60, 4);
  });

  it("expands on cluster hotspot hover, stays open across strip/ports without flicker, and collapses after leave delay", () => {
    vi.useFakeTimers();
    const onPortClick = vi.fn();
    const { container } = render(
      <CanvasNodeInputPorts
        {...baseProps}
        visibleCount={5}
        occupiedPortIndices={new Set([0, 1, 2])}
        onPortClick={onPortClick}
      />,
    );

    const root = container.querySelector("[data-canvas-input-port-cluster]")!;
    const trigger = container.querySelector<HTMLElement>("[data-canvas-input-port-cluster-trigger]")!;
    const strip = container.querySelector<HTMLElement>("[data-canvas-input-port-strip]")!;
    const port0 = container.querySelector<HTMLButtonElement>(`[${DATA_ATTR_PORT_INDEX}="0"]`)!;
    const port4 = container.querySelector<HTMLButtonElement>(`[${DATA_ATTR_PORT_INDEX}="4"]`)!;

    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");

    // Hovering cluster trigger expands immediately
    fireEvent.mouseEnter(trigger);
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("expanded");
    act(() => vi.advanceTimersByTime(500));
    expect(trigger.style.opacity).toBe("0");
    expect(trigger.style.pointerEvents).toBe("none");
    expect(port0.style.opacity).toBe("1");
    expect(port0.style.pointerEvents).toBe("auto");
    expect(parseFloat(port0.style.top) + parseFloat(port0.style.height) / 2).toBe(58);

    // Moving across strip -> port0 -> strip -> port4 never collapses
    fireEvent.mouseEnter(strip);
    fireEvent.mouseLeave(strip);
    fireEvent.mouseEnter(port0);
    act(() => {
      vi.advanceTimersByTime(INPUT_PORT_CLUSTER_LEAVE_DELAY_MS + 20);
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("expanded");

    fireEvent.click(port0);
    expect(onPortClick).toHaveBeenCalledWith(expect.anything(), 0);

    fireEvent.mouseLeave(port0);
    fireEvent.mouseEnter(port4);
    act(() => {
      vi.advanceTimersByTime(INPUT_PORT_CLUSTER_LEAVE_DELAY_MS + 20);
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("expanded");

    // Leaving port4 without re-entering strip/port collapses after leave delay
    fireEvent.mouseLeave(port4);
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("expanded");
    act(() => {
      vi.advanceTimersByTime(INPUT_PORT_CLUSTER_LEAVE_DELAY_MS);
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");
  });

  it("auto-expands when dragging a wire into connectable node region, ignores self/disabled, and stays open during detach reorder", () => {
    const store = createPortVisualStore();
    const { container, rerender } = render(
      <CanvasNodeInputPorts
        {...baseProps}
        visibleCount={4}
        occupiedPortIndices={new Set([0, 1, 2])}
        visualStore={store}
      />,
    );

    const root = container.querySelector("[data-canvas-input-port-cluster]")!;
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");

    // Dragging from another node over this node expands
    act(() => {
      store.setConnectFrom("node-source");
      store.setHoverNode?.("node-target");
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("expanded");

    // Leaving this node collapses
    act(() => {
      store.setHoverNode?.(null);
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");

    // Dragging from self onto self does NOT expand
    act(() => {
      store.setConnectFrom("node-target");
      store.setHoverNode?.("node-target");
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");

    // Disabled target does NOT expand on link drag
    rerender(
      <CanvasNodeInputPorts
        {...baseProps}
        visibleCount={4}
        occupiedPortIndices={new Set([0, 1, 2])}
        visual={{ disabled: true }}
        visualStore={store}
      />,
    );
    act(() => {
      store.setConnectFrom("node-source");
      store.setHoverNode?.("node-target");
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");

    // Detaching an occupied port from this node keeps it expanded (even if hotspot hover was active before pointer capture),
    // and collapses cleanly once detach finishes.
    rerender(
      <CanvasNodeInputPorts
        {...baseProps}
        visibleCount={4}
        occupiedPortIndices={new Set([0, 1, 2])}
        visual={{ disabled: false }}
        visualStore={store}
      />,
    );
    act(() => {
      store.setHoverNode?.(null);
      store.setConnectFrom(null);
    });
    const trigger = container.querySelector<HTMLElement>("[data-canvas-input-port-cluster-trigger]")!;
    fireEvent.mouseEnter(trigger);
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("expanded");

    act(() => {
      store.setConnectFrom("node-source");
      store.setDetachedToNodeId?.("node-target");
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("expanded");

    act(() => {
      store.setDetachedToNodeId?.(null);
      store.setConnectFrom(null);
    });
    expect(root.getAttribute("data-canvas-input-port-cluster")).toBe("collapsed");
  });

  it("enlarges transparent hit diameter of collapsed cluster when zoomed out in screenConstant mode (H07)", () => {
    const { container } = render(
      <CanvasNodeInputPorts
        {...baseProps}
        viewportScale={0.4}
        portSizingMode="screenConstant"
        visibleCount={6}
        occupiedPortIndices={new Set([0, 1, 2])}
      />,
    );
    const trigger = container.querySelector<HTMLElement>("[data-canvas-input-port-cluster-trigger]")!;
    expect(parseFloat(trigger.style.width)).toBe(64);
    expect(parseFloat(trigger.style.height)).toBe(64);
  });
});
