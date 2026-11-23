/**
 * K6 · canvasRootListenerBinder 单元测试
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { bindCanvasRootListeners } from './canvasRootListenerBinder';
import type { CanvasRootListenerRuntime } from './canvasRootListenerTypes';

function ref<T>(value: T): { current: T } {
  return { current: value };
}

function makeMockRuntime(overrides: Partial<CanvasRootListenerRuntime> = {}): CanvasRootListenerRuntime {
  const panRef = ref({ x: 0, y: 0 });
  const scaleRef = ref(1);
  const interactionPolicyRef = ref({ allowNodeDrag: true, allowMarquee: true });

  return {
    disabled: false,
    clickSelectMode: 'default',
    interactionPolicyRef,
    hostRectRef: ref({ left: 0, top: 0, width: 800, height: 600 } as DOMRect),
    nodesRef: ref([]),
    contentBoundsRef: ref({ minX: 0, minY: 0, maxX: 800, maxY: 600 }),
    renderContentBoundsRef: ref({ minX: 0, minY: 0, maxX: 800, maxY: 600 }),
    positionMapRef: ref(new Map()),
    panRef,
    scaleRef,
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
    onNodeDoubleClickRef: ref(undefined),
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
    dragLogSeqRef: ref(0),
    onNodeDragPrepareRef: ref(undefined),
    handleNodeMouseDown: vi.fn(),
    ...overrides,
  };
}

describe('bindCanvasRootListeners', () => {
  let el: HTMLDivElement;
  let runtime: CanvasRootListenerRuntime;
  let unbind: () => void;

  beforeEach(() => {
    el = document.createElement('div');
    el.tabIndex = -1;
    document.body.appendChild(el);
    runtime = makeMockRuntime();
    unbind = bindCanvasRootListeners(el, () => runtime);
  });

  afterEach(() => {
    unbind();
    el.remove();
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  });

  it('registers and unregisters root + window listeners', () => {
    unbind();
    const addSpy = vi.spyOn(el, 'addEventListener');
    const removeSpy = vi.spyOn(el, 'removeEventListener');
    const winAddSpy = vi.spyOn(window, 'addEventListener');
    const winRemoveSpy = vi.spyOn(window, 'removeEventListener');

    const teardown = bindCanvasRootListeners(el, () => runtime);

    expect(addSpy).toHaveBeenCalledWith('mousedown', expect.any(Function));
    expect(addSpy).toHaveBeenCalledWith('wheel', expect.any(Function), { passive: false });
    expect(winAddSpy).toHaveBeenCalledWith('mousemove', expect.any(Function));
    expect(winAddSpy).toHaveBeenCalledWith('mouseup', expect.any(Function));

    teardown();

    expect(removeSpy).toHaveBeenCalledWith('mousedown', expect.any(Function));
    expect(winRemoveSpy).toHaveBeenCalledWith('mousemove', expect.any(Function));
    expect(runtime.flushNotify).not.toHaveBeenCalled();
    expect(runtime.clearPendingClick).toHaveBeenCalledWith('component-cleanup');
    expect(runtime.clearResizeGesture).toHaveBeenCalled();

    unbind = () => {};
  });

  it('does not overwrite a host reset with the retiring canvas viewport', () => {
    let hostViewport = { panX: 20, panY: 20, scale: 1 };
    runtime.panRef.current = { x: -350, y: 90 };
    runtime.scaleRef.current = 0.6;
    runtime.flushNotify = vi.fn(() => {
      hostViewport = {
        panX: runtime.panRef.current.x,
        panY: runtime.panRef.current.y,
        scale: runtime.scaleRef.current,
      };
    });
    unbind();
    unbind = () => {};
    expect(hostViewport).toEqual({ panX: 20, panY: 20, scale: 1 });
  });

  it('ignores mousedown when disabled', () => {
    runtime.disabled = true;
    el.dispatchEvent(new MouseEvent('mousedown', { button: 1, bubbles: true }));
    expect(runtime.setIsMiddlePanning).not.toHaveBeenCalled();
  });

  it('middle button mousedown starts pan session', () => {
    runtime.panRef.current = { x: 10, y: 20 };
    el.dispatchEvent(
      new MouseEvent('mousedown', { button: 1, clientX: 100, clientY: 200, bubbles: true }),
    );

    expect(runtime.panStateRef.current).toEqual({
      startX: 100,
      startY: 200,
      originPanX: 10,
      originPanY: 20,
    });
    expect(runtime.setIsMiddlePanning).toHaveBeenCalledWith(true);
    expect(document.body.style.cursor).toBe('grabbing');
  });

  function rightMouse(target: EventTarget, type: string, x: number, y: number) {
    target.dispatchEvent(new MouseEvent(type, {
      button: 2, buttons: type === 'mouseup' ? 0 : 2, bubbles: true, cancelable: true,
      clientX: x, clientY: y,
    }));
  }

  it('leaves right presses on a text selection surface to its context menu', () => {
    el.setAttribute('data-ic-canvas-root', '');
    const node = el.appendChild(document.createElement('div'));
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-canvas-media-tile', '');
    node.setAttribute('data-node-id', 'text');
    const body = node.appendChild(document.createElement('div'));
    body.setAttribute('data-canvas-ui', '');
    body.setAttribute('data-canvas-no-right-pan', '');
    const text = body.appendChild(document.createElement('span'));
    const menu = vi.fn();
    body.addEventListener('contextmenu', menu);

    text.dispatchEvent(new PointerEvent('pointerdown', { button: 2, pointerType: 'mouse', bubbles: true }));
    rightMouse(text, 'mousedown', 10, 20);
    rightMouse(text, 'mousemove', 80, 90);
    rightMouse(text, 'mouseup', 80, 90);
    rightMouse(text, 'contextmenu', 80, 90);

    expect(runtime.handleNodeMouseDown).not.toHaveBeenCalled();
    expect(runtime.panTo).not.toHaveBeenCalled();
    expect(menu).toHaveBeenCalledOnce();
  });

  it.each(['press', 'release'])('opens the existing blank menu once when contextmenu arrives on %s', (timing) => {
    const onBlank = vi.fn();
    runtime.onBlankContextMenuRef.current = onBlank;
    rightMouse(el, 'mousedown', 10, 20);
    if (timing === 'press') rightMouse(el, 'contextmenu', 10, 20);
    rightMouse(el, 'mousemove', 11, 21);
    expect(onBlank).not.toHaveBeenCalled();
    rightMouse(el, 'mouseup', 11, 21);
    rightMouse(el, 'contextmenu', 11, 21);
    expect(onBlank).toHaveBeenCalledTimes(1);
    expect(runtime.panTo).not.toHaveBeenCalled();
    expect(runtime.flushNotify).not.toHaveBeenCalled();
  });

  it.each(['blank', 'node'])('pans from %s and suppresses both early and late menus', (surface) => {
    const target = surface === 'node' ? el.appendChild(document.createElement('div')) : el;
    if (surface === 'node') target.setAttribute('data-canvas-node', '');
    const onMenu = vi.fn();
    el.addEventListener('contextmenu', onMenu);
    runtime.onHistoryGesture = vi.fn();
    runtime.panRef.current = { x: 10, y: 20 };

    rightMouse(target, 'mousedown', 40, 50);
    rightMouse(target, 'contextmenu', 40, 50);
    rightMouse(window, 'mousemove', 70, 30);
    expect(runtime.panTo).toHaveBeenLastCalledWith(40, 0, 'pan', { source: 'user', kind: 'pan' });
    rightMouse(window, 'mousemove', 40, 50);
    rightMouse(window, 'mouseup', 40, 50);
    rightMouse(target, 'contextmenu', 40, 50);

    expect(onMenu).not.toHaveBeenCalled();
    expect(runtime.flushNotify).toHaveBeenCalledTimes(1);
    expect(runtime.onHistoryGesture).toHaveBeenNthCalledWith(1, { kind: 'pan', phase: 'start' });
    expect(runtime.onHistoryGesture).toHaveBeenNthCalledWith(2, { kind: 'pan', phase: 'end' });
    expect(runtime.panStateRef.current).toBeNull();
    expect(document.body.style.cursor).toBe('');

    rightMouse(target, 'mousedown', 40, 50);
    rightMouse(target, 'contextmenu', 40, 50);
    rightMouse(target, 'mouseup', 40, 50);
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(onMenu.mock.calls[0][0].target).toBe(target);
  });

  it('discards a pending menu on window blur', () => {
    const onBlank = vi.fn();
    runtime.onBlankContextMenuRef.current = onBlank;
    rightMouse(el, 'mousedown', 10, 20);
    rightMouse(el, 'contextmenu', 10, 20);
    window.dispatchEvent(new Event('blur'));
    rightMouse(el, 'mousemove', 30, 40);
    rightMouse(el, 'mouseup', 30, 40);
    rightMouse(el, 'contextmenu', 30, 40);
    expect(onBlank).not.toHaveBeenCalled();
    expect(runtime.panTo).not.toHaveBeenCalled();
  });

  it('blocks drag/pan when resize is active', () => {
    runtime.isResizeBlockingDrag = vi.fn(() => true);

    el.dispatchEvent(new MouseEvent('mousedown', { button: 1, bubbles: true }));
    expect(runtime.setIsMiddlePanning).not.toHaveBeenCalled();

    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    el.appendChild(node);
    node.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
    expect(runtime.handleNodeMouseDown).not.toHaveBeenCalled();
  });

  it('delegates node left-click mousedown to drag hook', () => {
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    el.appendChild(node);

    const ev = new MouseEvent('mousedown', { button: 0, bubbles: true });
    node.dispatchEvent(ev);

    expect(runtime.handleNodeMouseDown).toHaveBeenCalledWith(ev, node, 'n1');
  });

  it('ignores mousedown on canvas link ports (output/input)', () => {
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    const port = document.createElement('button');
    port.setAttribute('data-canvas-port', 'true');
    port.setAttribute('data-canvas-output-port', 'true');
    node.appendChild(port);
    el.appendChild(node);

    port.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));

    expect(runtime.handleNodeMouseDown).not.toHaveBeenCalled();
    expect(runtime.setIsMarqueeActive).not.toHaveBeenCalled();
  });

  it('ignores mousedown on data-edge-hit (does not start marquee)', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('data-edge-hit', 'true');
    svg.appendChild(path);
    el.appendChild(svg);

    path.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, clientX: 40, clientY: 40 }));

    expect(runtime.setIsMarqueeActive).not.toHaveBeenCalled();
    expect(runtime.applyBoxSelection).not.toHaveBeenCalled();
  });

  it('mouseup on data-edge-hit does not fire onBlankClick', () => {
    const onBlank = vi.fn();
    runtime.onBlankClickRef.current = onBlank;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('data-edge-hit', 'true');
    svg.appendChild(path);
    el.appendChild(svg);

    path.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));

    expect(onBlank).not.toHaveBeenCalled();
  });

  it('only emits a blank click outside connection ports and completed marquees', () => {
    const onBlank = vi.fn();
    runtime.onBlankClickRef.current = onBlank;
    const port = document.createElement('button');
    port.setAttribute('data-canvas-port', 'true');
    el.appendChild(port);
    port.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
    expect(onBlank).not.toHaveBeenCalled();

    el.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true, clientX: 15, clientY: 15 }));
    el.dispatchEvent(new MouseEvent('mousemove', { button: 0, bubbles: true, clientX: 50, clientY: 50 }));
    el.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true, clientX: 50, clientY: 50 }));
    expect(runtime.emitSelectionChange).toHaveBeenCalledWith(expect.any(Set), expect.objectContaining({ width: 35, height: 35 }));
    expect(onBlank).not.toHaveBeenCalled();

    el.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
    el.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
    expect(onBlank).toHaveBeenCalledOnce();
  });

  it('ctrl+node mousedown starts marquee when allowed', () => {
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    el.appendChild(node);

    node.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 0,
        ctrlKey: true,
        clientX: 50,
        clientY: 60,
        bubbles: true,
      }),
    );

    expect(runtime.setIsMarqueeActive).toHaveBeenCalledWith(true);
    expect(runtime.marqueeStateRef.current).toEqual({ startX: 50, startY: 60, originNodeId: 'n1' });
    expect(runtime.marqueeGestureActiveRef.current).toBe(true);
    expect(runtime.lastMarqueeRectRef.current).toEqual({
      left: 50,
      top: 60,
      width: 0,
      height: 0,
    });
    expect(runtime.setMarqueeRectState).toHaveBeenCalledWith({
      left: 50,
      top: 60,
      width: 0,
      height: 0,
    });
  });

  it('ctrl+node mousedown on data-canvas-ui does not start marquee', () => {
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    const scrubber = document.createElement('div');
    scrubber.setAttribute('data-canvas-ui', 'true');
    node.appendChild(scrubber);
    el.appendChild(node);

    scrubber.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 0,
        ctrlKey: true,
        clientX: 50,
        clientY: 60,
        bubbles: true,
      }),
    );

    expect(runtime.setIsMarqueeActive).not.toHaveBeenCalled();
    expect(runtime.handleNodeMouseDown).not.toHaveBeenCalled();
  });

  it('node left-click on data-canvas-ui does not start drag', () => {
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    const ui = document.createElement('div');
    ui.setAttribute('data-canvas-ui', 'true');
    node.appendChild(ui);
    el.appendChild(node);

    ui.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));

    expect(runtime.handleNodeMouseDown).not.toHaveBeenCalled();
  });

  it('ctrl+node zero-size mouseup toggles selection via applyClickSelectMode', () => {
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    el.appendChild(node);

    runtime.boxSelectedNodeIdsRef.current = new Set(['other']);
    node.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 0,
        ctrlKey: true,
        clientX: 50,
        clientY: 60,
        bubbles: true,
      }),
    );

    node.dispatchEvent(
      new MouseEvent('mouseup', { button: 0, clientX: 50, clientY: 60, bubbles: true }),
    );

    expect(runtime.applyBoxSelection).toHaveBeenCalledWith(new Set(['other', 'n1']));
    expect(runtime.emitSelectionChange).toHaveBeenCalledWith(new Set(['other', 'n1']), null);
  });

  it('ctrl+node meaningful marquee mouseup replaces selection with box hits', () => {
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    el.appendChild(node);

    runtime.boxSelectedNodeIdsRef.current = new Set(['other']);
    node.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 0,
        ctrlKey: true,
        clientX: 50,
        clientY: 60,
        bubbles: true,
      }),
    );

    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 120, bubbles: true }));
    el.dispatchEvent(
      new MouseEvent('mouseup', { button: 0, clientX: 120, clientY: 120, bubbles: true }),
    );

    expect(runtime.applyBoxSelection).toHaveBeenCalled();
    const lastCall = vi.mocked(runtime.applyBoxSelection).mock.calls.at(-1);
    expect(lastCall?.[0]).not.toEqual(new Set(['other', 'n1']));
    const lastEmit = vi.mocked(runtime.emitSelectionChange).mock.calls.at(-1);
    expect(lastEmit?.[1]).toEqual({
      left: 50,
      top: 60,
      width: 70,
      height: 60,
    });
  });

  it('meaningful marquee mouseup parks focus on canvas root (INV-SEG-DEL-SEL-08)', () => {
    const ta = document.createElement('textarea');
    document.body.appendChild(ta);
    ta.focus();

    const down = new MouseEvent('mousedown', {
      button: 0,
      clientX: 10,
      clientY: 20,
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(down);
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 80, clientY: 80, bubbles: true }));
    el.dispatchEvent(
      new MouseEvent('mouseup', { button: 0, clientX: 80, clientY: 80, bubbles: true }),
    );

    expect(document.activeElement).toBe(el);
    ta.remove();
  });

  it('blank mousedown clears selection and starts marquee', () => {
    const ev = new MouseEvent('mousedown', {
      button: 0,
      clientX: 10,
      clientY: 20,
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(ev);

    expect(ev.defaultPrevented).toBe(true);
    expect(runtime.applyBoxSelection).toHaveBeenCalledWith(new Set());
    expect(runtime.setIsMarqueeActive).toHaveBeenCalledWith(true);
    expect(runtime.marqueeGestureActiveRef.current).toBe(true);
  });

  it('blank marquee start blurs focused textarea (INV-SEG-DEL-SEL-04)', () => {
    const ta = document.createElement('textarea');
    document.body.appendChild(ta);
    ta.focus();
    expect(document.activeElement).toBe(ta);

    el.dispatchEvent(
      new MouseEvent('mousedown', { button: 0, clientX: 10, clientY: 20, bubbles: true }),
    );

    expect(document.activeElement).not.toBe(ta);
    ta.remove();
  });

  it('ctrl+node marquee start blurs focused textarea', () => {
    const ta = document.createElement('textarea');
    document.body.appendChild(ta);
    ta.focus();
    const node = document.createElement('div');
    node.setAttribute('data-canvas-node', '');
    node.setAttribute('data-node-id', 'n1');
    el.appendChild(node);

    node.dispatchEvent(
      new MouseEvent('mousedown', {
        button: 0,
        ctrlKey: true,
        clientX: 50,
        clientY: 60,
        bubbles: true,
      }),
    );

    expect(document.activeElement).not.toBe(ta);
    ta.remove();
  });

  it('mousemove with active pan calls panTo', () => {
    runtime.panStateRef.current = {
      startX: 100,
      startY: 100,
      originPanX: 0,
      originPanY: 0,
    };

    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 120, clientY: 130 }));

    expect(runtime.panTo).toHaveBeenCalledWith(20, 30, "pan", { source: "user", kind: "pan" });
  });

  it('ignores wheel inside data-canvas-ui-scroll when content can scroll', () => {
    const panel = document.createElement('div');
    panel.setAttribute('data-canvas-ui', 'true');
    panel.setAttribute('data-canvas-ui-scroll', 'true');
    Object.defineProperty(panel, 'clientHeight', { value: 100, configurable: true });
    Object.defineProperty(panel, 'scrollHeight', { value: 300, configurable: true });
    Object.defineProperty(panel, 'scrollTop', { value: 50, configurable: true, writable: true });
    const scrollArea = document.createElement('div');
    panel.appendChild(scrollArea);
    el.appendChild(panel);

    const ev = new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true });
    const preventSpy = vi.spyOn(ev, 'preventDefault');
    scrollArea.dispatchEvent(ev);

    expect(preventSpy).not.toHaveBeenCalled();
    expect(runtime.zoomAt).not.toHaveBeenCalled();
    expect(runtime.panTo).not.toHaveBeenCalled();
  });

  it('zooms over data-canvas-ui-scroll when content does not overflow', async () => {
    const panel = document.createElement('div');
    panel.setAttribute('data-canvas-ui', 'true');
    panel.setAttribute('data-canvas-ui-scroll', 'true');
    Object.defineProperty(panel, 'clientHeight', { value: 200, configurable: true });
    Object.defineProperty(panel, 'scrollHeight', { value: 200, configurable: true });
    Object.defineProperty(panel, 'scrollTop', { value: 0, configurable: true });
    const scrollArea = document.createElement('div');
    panel.appendChild(scrollArea);
    el.appendChild(panel);

    const ev = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true });
    const preventSpy = vi.spyOn(ev, 'preventDefault');
    scrollArea.dispatchEvent(ev);

    expect(preventSpy).toHaveBeenCalled();
    await new Promise<void>((resolve) => setTimeout(resolve, 40));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(runtime.zoomAt).toHaveBeenCalled();
  });

  it('handles wheel inside data-canvas-ui without scroll (e.g. video tile stage)', async () => {
    const stage = document.createElement('div');
    stage.setAttribute('data-canvas-ui', 'true');
    el.appendChild(stage);

    const ev = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true });
    const preventSpy = vi.spyOn(ev, 'preventDefault');
    stage.dispatchEvent(ev);

    expect(preventSpy).toHaveBeenCalled();
    await new Promise<void>((resolve) => setTimeout(resolve, 40));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(runtime.zoomAt).toHaveBeenCalled();
  });

  it('mouseleave with buttons 0 and huge clientX aborts drag and never commits', () => {
    const order: string[] = [];
    runtime.abortNodeDragForResizeRef = ref((reason: string) => {
      order.push(`abort:${reason}`);
    });
    const leaveHost = vi.fn(() => {
      order.push("leave");
    });
    runtime.onNodeDragLeaveHostRef = ref(leaveHost);
    runtime.dragStateRef.current = {
      startX: 10,
      startY: 10,
      originPos: { x: 0, y: 0 },
      originMultiPositions: {},
      nodeId: "n1",
      isMulti: false,
      hasMoved: true,
      onClickIfNoDrag: null,
    };

    el.dispatchEvent(
      new MouseEvent("mouseleave", { buttons: 0, clientX: 8000, clientY: 8000, bubbles: false }),
    );

    expect(runtime.commitDrag).not.toHaveBeenCalled();
    expect(order).toEqual(["leave", "abort:host_leave"]);
    expect(leaveHost).toHaveBeenCalledWith({
      nodeId: "n1",
      hasMoved: true,
      exportNodeIds: ["n1"],
    });
  });

  it('mouseleave multi-drag leave payload includes originMultiPositions keys', () => {
    const leaveHost = vi.fn();
    runtime.onNodeDragLeaveHostRef = ref(leaveHost);
    runtime.dragStateRef.current = {
      startX: 10,
      startY: 10,
      originPos: { x: 0, y: 0 },
      originMultiPositions: { n2: { x: 1, y: 1 }, n3: { x: 2, y: 2 } },
      nodeId: "n1",
      isMulti: true,
      hasMoved: true,
      onClickIfNoDrag: null,
    };

    el.dispatchEvent(
      new MouseEvent("mouseleave", { buttons: 0, clientX: 8000, clientY: 8000, bubbles: false }),
    );

    expect(leaveHost).toHaveBeenCalledWith({
      nodeId: "n1",
      hasMoved: true,
      exportNodeIds: ["n1", "n2", "n3"],
    });
  });
});

