/**
 * K0.3 DOM 表征 — 多选拖 commit / flushSync 跟手
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent } from '@testing-library/react';
import {
  makeNode,
  renderControlledICReady,
  simulateDrag,
  simulateDragMove,
  getNodeEl,
  parseTranslate3d,
} from './infiniteCanvasTestHarness';

describe('IC Multi-Select Drag DOM Characterization', () => {
  it('K0.3-4: 多选拖 a +10px → onAllNodePositionsCommit 1 次含 a,b 同 Δ', async () => {
    const onAllNodePositionsCommit = vi.fn();
    const { container } = await renderControlledICReady({
      initialNodes: [makeNode('a', 100, 200), makeNode('b', 300, 200)],
      initialSelectedIds: new Set(['a', 'b']),
      syncCommits: true,
      onAllNodePositionsCommit,
    });

    act(() => {
      simulateDrag(getNodeEl(container, 'a'), { x: 200, y: 300 }, { x: 210, y: 310 });
    });

    expect(onAllNodePositionsCommit).toHaveBeenCalledTimes(1);
    const payload = onAllNodePositionsCommit.mock.calls[0][0];
    expect(payload.a).toEqual({ x: 110, y: 210 });
    expect(payload.b).toEqual({ x: 310, y: 210 });
    expect(payload.b.x - 300).toBe(payload.a.x - 100);
    expect(payload.b.y - 200).toBe(payload.a.y - 200);
  });

  it('K0.3-5: 多选拖 move 中 a,b transform 同步变化', async () => {
    const { container } = await renderControlledICReady({
      initialNodes: [makeNode('a', 100, 200), makeNode('b', 300, 200)],
      initialSelectedIds: new Set(['a', 'b']),
      syncCommits: false,
    });

    const nodeA = getNodeEl(container, 'a');
    const nodeB = getNodeEl(container, 'b');
    const beforeA = parseTranslate3d(nodeA);
    const beforeB = parseTranslate3d(nodeB);

    act(() => {
      simulateDragMove(nodeA, { x: 200, y: 300 }, { x: 220, y: 320 });
    });

    const afterA = parseTranslate3d(nodeA);
    const afterB = parseTranslate3d(nodeB);
    const dAx = afterA.x - beforeA.x;
    const dAy = afterA.y - beforeA.y;
    const dBx = afterB.x - beforeB.x;
    const dBy = afterB.y - beforeB.y;

    expect(Math.abs(dAx - dBx)).toBeLessThan(0.01);
    expect(Math.abs(dAy - dBy)).toBeLessThan(0.01);
    expect(Math.hypot(dAx, dAy)).toBeGreaterThanOrEqual(8);
  });

  it.each([0, 12])('keeps the group at the grab point through wheel pan with %i px of mouse travel', async (travel) => {
    const commit = vi.fn();
    const { container } = await renderControlledICReady({
      initialNodes: [makeNode('a', 100, 100), makeNode('b', 160, 140)],
      initialSelectedIds: new Set(['a', 'b']),
      initialViewport: { panX: 0, panY: 0, scale: 2 },
      onAllNodePositionsCommit: commit,
    });
    const a = getNodeEl(container, 'a');
    const b = getNodeEl(container, 'b');
    const before = [a, b].map(parseTranslate3d);
    const pointer = { clientX: 200 + travel, clientY: 200 };
    vi.useFakeTimers();
    try {
      fireEvent.mouseDown(a, { clientX: 200, clientY: 200, button: 0 });
      if (travel) fireEvent.mouseMove(document, pointer);
      fireEvent.wheel(a, { ...pointer, deltaX: 24, deltaY: -16, deltaMode: 0 });
      act(() => { vi.advanceTimersByTime(40); });
      for (const [i, node] of [a, b].entries()) {
        expect(parseTranslate3d(node)).toEqual({ x: before[i].x + (24 + travel) / 2, y: before[i].y - 8 });
      }
      expect(commit).not.toHaveBeenCalled();
      if (travel) {
        pointer.clientX += 6;
        fireEvent.mouseMove(document, pointer);
      }
      fireEvent.mouseUp(a, { ...pointer, button: 0 });
      const dx = (pointer.clientX - 200 + 24) / 2;
      expect(commit).toHaveBeenCalledTimes(1);
      expect(commit).toHaveBeenCalledWith({
        a: { x: 100 + dx, y: 92 },
        b: { x: 160 + dx, y: 132 },
      });
      act(() => { vi.advanceTimersByTime(150); });
      expect(commit).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves selected members inside a selected group without moving its frame', async () => {
    const onAllNodePositionsCommit = vi.fn();
    const { container } = await renderControlledICReady({
      initialNodes: [
        { ...makeNode('group', 80, 160, 380, 200), isGroupFrame: true },
        makeNode('a', 100, 200),
        makeNode('b', 300, 200),
      ],
      initialSelectedIds: new Set(['group', 'a', 'b']),
      onAllNodePositionsCommit,
    });
    const frame = getNodeEl(container, 'group');
    const beforeFrame = parseTranslate3d(frame);
    const member = getNodeEl(container, 'a');

    act(() => {
      simulateDragMove(member, { x: 200, y: 300 }, { x: 220, y: 310 });
    });
    expect(parseTranslate3d(frame)).toEqual(beforeFrame);
    act(() => {
      fireEvent.mouseUp(member, { clientX: 220, clientY: 310, button: 0 });
    });

    expect(onAllNodePositionsCommit).toHaveBeenCalledExactlyOnceWith({
      group: { x: 80, y: 160 },
      a: { x: 120, y: 210 },
      b: { x: 320, y: 210 },
    });
  });

  it('moves the frame and its unselected members when dragging the frame', async () => {
    const onAllNodePositionsCommit = vi.fn();
    const { container } = await renderControlledICReady({
      initialNodes: [
        { ...makeNode('group', 80, 160, 380, 200), isGroupFrame: true },
        makeNode('a', 100, 200),
        makeNode('b', 300, 200),
      ],
      initialSelectedIds: new Set(['group']),
      resolveDragCompanionIds: (id) => id === 'group' ? ['a', 'b'] : [],
      onAllNodePositionsCommit,
    });

    act(() => {
      simulateDrag(getNodeEl(container, 'group'), { x: 120, y: 170 }, { x: 140, y: 180 });
    });

    expect(onAllNodePositionsCommit).toHaveBeenCalledExactlyOnceWith({
      group: { x: 100, y: 170 },
      a: { x: 120, y: 210 },
      b: { x: 320, y: 210 },
    });
  });
});
