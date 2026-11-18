/**
 * INV-CANVAS-TILE-RESET · harness: reset-size hit does not call onNodeDoubleClick; body still does.
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { bindCanvasRootListeners } from "../../listeners/canvasRootListenerBinder";
import type { CanvasRootListenerRuntime } from "../../listeners/canvasRootListenerTypes";
import { CANVAS_TILE_RESET_SIZE_ATTR } from "../../interaction/tileResetEvents";

function ref<T>(value: T): { current: T } {
  return { current: value };
}

function makeMockRuntime(overrides: Partial<CanvasRootListenerRuntime> = {}): CanvasRootListenerRuntime {
  return {
    disabled: false,
    clickSelectMode: "default",
    interactionPolicyRef: ref({ allowNodeDrag: true, allowMarquee: true }),
    hostRectRef: ref({ left: 0, top: 0, width: 800, height: 600 } as DOMRect),
    nodesRef: ref([]),
    contentBoundsRef: ref({ minX: 0, minY: 0, maxX: 800, maxY: 600 }),
    renderContentBoundsRef: ref({ minX: 0, minY: 0, maxX: 800, maxY: 600 }),
    positionMapRef: ref(new Map()),
    panRef: ref({ x: 0, y: 0 }),
    scaleRef: ref(1),
    panStateRef: ref(null),
    marqueeStateRef: ref(null),
    marqueeGestureActiveRef: ref(false),
    lastMarqueeRectRef: ref(null),
    dragStateRef: ref(null),
    dragCommitHandledRef: ref(false),
    dragPositionsRef: ref({}),
    dragSessionActiveRef: ref(false),
    postCommitFreezeRef: ref(null),
    frozenPositionsRef: ref(new Map()),
    frozenContentBoundsRef: ref(null),
    rafRef: ref(null),
    pendingDeltaRef: ref(null),
    activeDragLogRef: ref(null),
    boxSelectedNodeIdsRef: ref(new Set()),
    clickIntentRef: ref(null),
    clickTimerRef: ref(null),
    onBlankContextMenuRef: ref(undefined),
    onBlankClickRef: ref(undefined),
    onNodeDoubleClickRef: ref(vi.fn()),
    onDragStateChangeRef: ref(undefined),
    onNodeDragScreenMoveRef: ref(undefined),
    panTo: vi.fn(),
    zoomAt: vi.fn(),
    flushNotify: vi.fn(),
    applyPanDeltaThenZoomAt: vi.fn(),
    computeContentBounds: vi.fn(() => ({ minX: 0, minY: 0, maxX: 800, maxY: 600 })),
    isResizeBlockingDrag: vi.fn(() => false),
    clearPendingClick: vi.fn(),
    clearResizeGesture: vi.fn(),
    finishResizeGestureRef: ref(vi.fn()),
    applyBoxSelection: vi.fn(),
    emitSelectionChange: vi.fn(),
    tryManualNodeDoubleClick: vi.fn(() => false),
    dispatchNodeDoubleClick: vi.fn(),
    commitDrag: vi.fn(),
    flushDragFrame: vi.fn(),
    logDrag: vi.fn(),
    setDragSessionActive: vi.fn(),
    setDraggingId: vi.fn(),
    setDragPositions: vi.fn(),
    setMarqueeRectState: vi.fn(),
    setIsMarqueeActive: vi.fn(),
    setIsMiddlePanning: vi.fn(),
    abortNodeDragForResizeRef: ref(vi.fn()),
    onNodeDragLeaveHostRef: ref(undefined),
    nodeDragSessionCleanupRef: ref(null),
    touchPinchPendingRef: ref(null),
    touchPinchRafRef: ref(null),
    touchPinchStateRef: ref(null),
    lastNodeClickRef: ref(null),
    lastDblDispatchRef: ref(null),
    handleNodeMouseDown: vi.fn(),
    processNodeDragPointerMove: vi.fn(),
    finishNodeDragFromEvent: vi.fn(),
    ...overrides,
  } as CanvasRootListenerRuntime;
}

describe("canvas tile reset-size dblclick isolation", () => {
  let el: HTMLDivElement;
  let cleanup: (() => void) | undefined;
  let runtime: CanvasRootListenerRuntime;

  beforeEach(() => {
    el = document.createElement("div");
    document.body.appendChild(el);
    runtime = makeMockRuntime();
    cleanup = bindCanvasRootListeners(el, () => runtime);
  });

  afterEach(() => {
    cleanup?.();
    el.remove();
  });

  it("reset-size hit allows node drag and keeps double-click isolated", () => {
    const node = document.createElement("div");
    node.setAttribute("data-canvas-node", "");
    node.setAttribute("data-node-id", "n1");
    const hit = document.createElement("div");
    hit.setAttribute(CANVAS_TILE_RESET_SIZE_ATTR, "true");
    const onReset = vi.fn();
    hit.addEventListener("canvas-tile-reset-size-dblclick", onReset);
    node.appendChild(hit);
    el.appendChild(node);

    hit.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
    expect(runtime.handleNodeMouseDown).toHaveBeenCalledWith(expect.any(MouseEvent), node, "n1");

    hit.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(runtime.dispatchNodeDoubleClick).not.toHaveBeenCalled();
  });

  it("body dblclick still dispatches onNodeDoubleClick", () => {
    const node = document.createElement("div");
    node.setAttribute("data-canvas-node", "");
    node.setAttribute("data-node-id", "n1");
    const body = document.createElement("div");
    body.textContent = "body";
    node.appendChild(body);
    el.appendChild(node);

    body.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));

    expect(runtime.dispatchNodeDoubleClick).toHaveBeenCalledWith("n1", "native");
  });
});
