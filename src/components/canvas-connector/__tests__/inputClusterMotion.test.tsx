import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createPortVisualStore, computeEdgeScreenBezier } from "../../../domain/canvas-connector";
import { INPUT_PORT_CLUSTER_DURATION_MS, INPUT_PORT_CLUSTER_LEAVE_DELAY_MS } from "../../../domain/canvas-connector/visual/tokens";
import { CanvasBezierEdge } from "../CanvasBezierEdge";
import { CanvasNodeInputPorts } from "../CanvasNodeInputPorts";
import { getInputPortExpansion } from "../inputClusterMotion";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const profile = {
  profileId: "target", distributionMode: "centerSpan" as const, portReferenceMinDimensionPx: 180,
  portSizingMode: "screenConstant" as const,
  portGeometry: {
    inputPortAnchorLeftPx: -4, inputPortAnchorTopBiasPx: 0, outputPortAnchorRightPx: -4,
    inputEdgeAnchorOffsetX: 0, outputEdgeAnchorExtraX: 0,
  },
};

function fixture(count = 5, threshold = 3) {
  const store = createPortVisualStore();
  const target = "same-id";
  const indices = [0, count - 1];
  const geometry = {
    fromNode: { x: 0, y: 0, width: 120, height: 100 },
    toNode: { x: 500, y: 100, width: 240, height: 140 },
    toPortLayout: { anchorTopPx: 20, layoutHeight: 120 },
    fromProfile: profile, toProfile: profile, scale: 1.5, visibleInputPortCount: count,
  };
  const { container, unmount } = render(
    <>
      <svg>
        {indices.map(i => (
          <CanvasBezierEdge key={i} {...geometry} visualStore={store}
            edge={{ id: String(i), fromNodeId: "source-" + i, toNodeId: target }}
            fromPosition={geometry.fromNode} toPosition={geometry.toNode}
            toPortIndex={i} selected={i === 0} />
        ))}
      </svg>
      <CanvasNodeInputPorts nodeId={target} nodeWidth={240} nodeHeight={120}
        anchorTopPx={20} fullNodeHeight={140} visibleCount={count} collapseThreshold={threshold}
        portReferenceMinDimensionPx={180} viewportScale={geometry.scale} portSizingMode="screenConstant"
        occupiedPortIndices={new Set(indices)} visual={{}} visualStore={store}
        onPortPointerDown={vi.fn()} onPortClick={vi.fn()} />
    </>,
  );
  function positions() {
    return Array.from(container.querySelectorAll("[data-edge-hit]"), (hit, index) => {
      const d = hit.getAttribute("d")!;
      expect(hit.nextElementSibling?.getAttribute("d")).toBe(d);
      const y = Number(d.split(" ").at(-1));
      const button = container.querySelectorAll("button")[indices[index]!]!;
      expect(y).toBeCloseTo(100 + parseFloat(button.style.top) + parseFloat(button.style.height) / 2);
      const screen = computeEdgeScreenBezier({
        ...geometry, offsetX: 20, offsetY: -18, toPortIndex: indices[index]!,
        inputPortExpansion: getInputPortExpansion(store, target, count),
      });
      expect(screen.p3.y).toBeCloseTo(y * geometry.scale - 18);
      return y;
    });
  }
  return { store, positions, unmount,
    enter: () => fireEvent.mouseEnter(container.querySelector("[data-canvas-input-port-cluster-trigger]")!),
    leave: () => fireEvent.mouseLeave(container.querySelector("[data-canvas-input-port-strip]")!),
  };
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

it("keeps selected and ordinary wires on their ports throughout motion and reverses without jumping", () => {
  vi.useFakeTimers();
  const a = fixture();
  const other = fixture();
  expect(a.positions()).toEqual([180, 180]);
  a.enter();
  advance(INPUT_PORT_CLUSTER_DURATION_MS / 2);
  const [first] = a.positions();
  expect(first).toBeGreaterThan(164);
  expect(first).toBeLessThan(180);
  advance(INPUT_PORT_CLUSTER_DURATION_MS / 2 + 20);
  expect(a.positions()).toEqual([148, 212]);
  expect(other.positions()).toEqual([180, 180]);
  a.leave();
  advance(INPUT_PORT_CLUSTER_LEAVE_DELAY_MS);
  advance(160);
  const halfway = a.positions();
  expect(halfway[0]).toBeGreaterThan(148);
  expect(halfway[0]).toBeLessThan(180);
  a.enter();
  expect(a.positions()).toEqual(halfway);
  advance(INPUT_PORT_CLUSTER_DURATION_MS + 20);
  expect(a.positions()).toEqual([148, 212]);
  a.leave();
  advance(INPUT_PORT_CLUSTER_LEAVE_DELAY_MS);
  advance(INPUT_PORT_CLUSTER_DURATION_MS + 20);
  expect(a.positions()).toEqual([180, 180]);
});

it("honors small groups and custom thresholds, including overflow on short tiles", () => {
  expect(fixture(2).positions()).toEqual([172, 188]);
  expect(fixture(3, 4).positions()).toEqual([164, 196]);
  expect(fixture(2, 2).positions()).toEqual([180, 180]);
  expect(fixture(15).positions()).toEqual([180, 180]);
});

it("keeps the transition with OS animations disabled and resets on unmount", () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const a = fixture();
  act(() => {
    a.store.setConnectFrom("source");
    a.store.setHoverNode?.("same-id");
  });
  advance(160);
  expect(a.positions()[0]).toBeGreaterThan(148);
  expect(a.positions()[0]).toBeLessThan(180);
  advance(300);
  expect(a.positions()).toEqual([148, 212]);
  act(() => a.store.setHoverNode?.(null));
  advance(160);
  expect(a.positions()[0]).toBeGreaterThan(148);
  expect(a.positions()[0]).toBeLessThan(180);
  advance(300);
  expect(a.positions()).toEqual([180, 180]);
  act(() => a.store.setDetachedToNodeId?.("same-id"));
  advance(INPUT_PORT_CLUSTER_DURATION_MS + 20);
  expect(a.positions()).toEqual([148, 212]);
  a.unmount();
  expect(getInputPortExpansion(a.store, "same-id", 5)).toBe(0);
});
