/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRef } from 'react';
import type React from 'react';
import { isResizeSessionBlocking, useCanvasNodeResize } from '../useCanvasNodeResize';
import { finishCanvasNodeDragFromEvent } from '../canvasNodeDragFinishEvent';
import { createCanvasRootWheelTouchHandlers } from '../../listeners/canvasRootListenerWheelTouch';
import { useCanvasNodeDrag } from '../useCanvasNodeDrag';
import { useCanvasDragSessionRefs } from '../../core/useCanvasDragSessionRefs';
import type { DragState } from '../../core/types';

describe('K5.4 resize/drag mutex', () => {
  // K5.4-1
  it('K5.4-1: resizePendingRef 置位 → isResizeSessionBlocking 同步 true', () => {
    expect(isResizeSessionBlocking(null, null)).toBe(false);
    expect(isResizeSessionBlocking({ nodeId: 'a', mode: 'se', pointerId: 1 }, null)).toBe(true);
    expect(isResizeSessionBlocking(null, { nodeId: 'a' })).toBe(true);
  });

  // K5.4-2
  it('K5.4-2: finishNodeDragFromEvent 在 blocking 时 abort 且不 commit', () => {
    const abort = vi.fn();
    const commitDrag = vi.fn();
    const dragStateRef = { current: { hasMoved: true, nodeId: 'a' } as DragState | null };
    finishCanvasNodeDragFromEvent({
      dragStateRef: dragStateRef as React.MutableRefObject<DragState | null>,
      rafRef: { current: null },
      abortNodeDragForResizeRef: { current: abort },
      isResizeBlockingDrag: () => true,
      teardownNodeDragSession: vi.fn(),
      setDragSessionActive: vi.fn(),
      nodeScreenCenterFromDrag: () => null,
      onNodeDragScreenMoveRef: { current: undefined },
      scaleRef: { current: 1 },
      resolveNodeDragCommitPositions: () => ({}),
      frozenContentBoundsRef: { current: null },
      contentBoundsRef: { current: { minX: 0, minY: 0, maxX: 400, maxY: 300 } },
      nodesRef: { current: [] },
      computeContentBounds: () => ({ minX: 0, minY: 0, maxX: 400, maxY: 300 }),
      activeDragLogRef: { current: null },
      logDrag: vi.fn(),
      dragCommitHandledRef: { current: false },
      postCommitFreezeRef: { current: null },
      commitDrag,
      setDragPositions: vi.fn(),
      setDraggingId: vi.fn(),
      tryManualNodeDoubleClick: () => false,
      clearPendingClick: vi.fn(),
      clickIntentRef: { current: null },
      clickSelectMode: 'default',
      boxSelectedNodeIdsRef: { current: new Set() },
      applyBoxSelection: vi.fn(),
      clickTimerRef: { current: null },
      onDragStateChangeRef: { current: undefined },
      pendingDeltaRef: { current: null },
      frozenPositionsRef: { current: new Map() },
    }, { clientX: 120, clientY: 120, button: 0 } as MouseEvent);

    expect(abort).toHaveBeenCalledWith('finish_while_resize');
    expect(commitDrag).not.toHaveBeenCalled();
  });

  // K5.4-2b: processNodeDragPointerMove blocking → no-op
  it('K5.4-2: processNodeDragPointerMove 在 blocking 时 no-op', () => {
    const onDragStateChange = vi.fn();
    const { result } = renderHook(() => {
      const sessionRefs = useCanvasDragSessionRefs();
      const scaleRef = useRef(1);
      const panRef = useRef({ x: 0, y: 0 });
      const nodesRef = useRef([{ id: 'a', x: 0, y: 0, width: 100, height: 100, data: null }]);
      const positionMapRef = useRef(new Map([['a', { x: 0, y: 0 }]]));
      sessionRefs.dragStateRef.current = {
        startX: 50,
        startY: 50,
        originPos: { x: 0, y: 0 },
        originMultiPositions: {},
        nodeId: 'a',
        isMulti: false,
        hasMoved: false,
        onClickIfNoDrag: null,
      };
      return useCanvasNodeDrag({
        nodes: nodesRef.current,
        scaleRef,
        panRef,
        positionMap: positionMapRef.current,
        positionMapRef,
        nodesRef,
        contentBoundsRef: { current: { minX: 0, minY: 0, maxX: 400, maxY: 300 } },
        selectedIdsRef: { current: new Set(['a']) },
        interactionPolicyRef: { current: { allowNodeDrag: true } },
        sessionRefs,
        hostRectRef: { current: null },
        computeContentBounds: () => ({ minX: 0, minY: 0, maxX: 400, maxY: 300 }),
        isResizeBlockingDrag: () => true,
        clickIntentRef: { current: null },
        applyBoxSelection: vi.fn(),
        boxSelectedNodeIdsRef: { current: new Set(['a']) },
        nodeLastDraggedAtRef: { current: {} },
        setNodeLastDraggedAt: vi.fn(),
        onNodeDragStackAtCommitRef: { current: undefined },
        tryManualNodeDoubleClick: () => false,
        clearPendingClick: vi.fn(),
        clickSelectMode: 'default',
        clickTimerRef: { current: null },
        abortNodeDragForResizeRef: { current: vi.fn() },
        onDragStateChange,
      });
    });

    act(() => {
      result.current.processNodeDragPointerMove(80, 80);
    });

    expect(onDragStateChange).not.toHaveBeenCalled();
    expect(result.current.draggingId).toBeNull();
  });

  // K5.4-3
  it('K5.4-3: resize 越过阈值 → abortNodeDragForResize 被调用', () => {
    const abortNodeDragForResizeRef = { current: vi.fn() };
    const { result } = renderHook(() => {
      const scaleRef = useRef(1);
      return useCanvasNodeResize({
        nodes: [{ id: 'a', x: 0, y: 0, width: 100, height: 100, data: null }],
        scaleRef,
        resizeLockAspectRatio: true,
        abortNodeDragForResizeRef,
      });
    });

    const nodeEl = document.createElement('div');
    nodeEl.setAttribute('data-canvas-node', '');
    document.body.appendChild(nodeEl);
    nodeEl.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;

    act(() => {
      result.current.startResize('a', {
        pointerId: 42,
        clientX: 100,
        clientY: 100,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
        currentTarget: nodeEl,
      } as unknown as React.PointerEvent);
    });

    expect(result.current.isResizeBlockingDrag()).toBe(true);

    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', {
        pointerId: 42,
        clientX: 120,
        clientY: 120,
        bubbles: true,
      }));
    });

    expect(abortNodeDragForResizeRef.current).toHaveBeenCalledWith('resize_threshold_crossed');
    document.body.removeChild(nodeEl);
  });

  // K5.4-4
  it('K5.4-4: handleWheel 在 blocking 时不 pan/zoom', () => {
    const panTo = vi.fn();
    const zoomAt = vi.fn();
    const el = document.createElement('div');
    el.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;

    const { handleWheel } = createCanvasRootWheelTouchHandlers(el, () => ({
      isResizeBlockingDrag: () => true,
      panRef: { current: { x: 0, y: 0 } },
      scaleRef: { current: 1 },
      contentBoundsRef: { current: { minX: 0, minY: 0, maxX: 400, maxY: 300 } },
      panTo,
      zoomAt,
      flushNotify: vi.fn(),
    } as unknown as import('../../listeners/canvasRootListenerTypes').CanvasRootListenerRuntime));

    const ev = new WheelEvent('wheel', { deltaY: -100, clientX: 100, clientY: 100, bubbles: true, cancelable: true });
    handleWheel(ev);
    expect(panTo).not.toHaveBeenCalled();
    expect(zoomAt).not.toHaveBeenCalled();
  });
});
