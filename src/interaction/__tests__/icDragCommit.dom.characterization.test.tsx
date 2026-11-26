/**
 * K0.3 DOM 表征 — 单节点 drag / click / blur / 连拖
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React, { createContext, useContext, useState } from 'react';
import { act, render, waitFor, fireEvent } from '@testing-library/react';
import {
  makeNode,
  renderICReady,
  simulateDrag,
  simulateClick,
  simulateDragMove,
  getNodeEl,
} from './infiniteCanvasTestHarness';
import { InfiniteCanvas } from '../../InfiniteCanvas';
import type { CanvasInteractionApi } from '../../types';
import { useCanvasViewportScale } from '../../canvas-chrome/CanvasViewportScaleContext';

describe('IC Drag DOM Characterization', () => {
  it('mounts only nodes in the first measured viewport', async () => {
    const renderNode = vi.fn(({ node }) => (
      <div data-canvas-node data-node-id={node.id}>{node.id}</div>
    ));
    const { container } = await renderICReady({
      nodes: [makeNode('near', 100, 100), makeNode('far', 3000, 3000)],
      renderNode,
    });

    expect(getNodeEl(container, 'near').textContent).toBe('near');
    expect(renderNode.mock.calls.map(([props]) => props.node.id)).not.toContain('far');
  });

  it('shares the world-layer zoom with host and package content without remounting it', async () => {
    const HostScale = createContext(1);
    const canvasInteractionRef: { current: CanvasInteractionApi | null } = { current: null };

    function Tile() {
      const hostScale = useContext(HostScale);
      const packageScale = useCanvasViewportScale();
      return <div data-canvas-node data-node-id="a">{hostScale}/{packageScale}</div>;
    }

    const { container } = await renderICReady({
      nodes: [makeNode('a', 100, 100)],
      canvasInteractionRef,
      worldLayerScaleContext: HostScale,
      renderNode: () => <Tile />,
    });
    const tile = getNodeEl(container, 'a');
    expect(tile.textContent).toBe('1/1');

    act(() => {
      canvasInteractionRef.current?.applyViewport?.({ panX: 0, panY: 0, scale: 2 });
    });

    await waitFor(() => expect(tile.textContent).toBe('2/2'));
    expect(getNodeEl(container, 'a')).toBe(tile);
  });

  it('K0.3-1: 单 node 拖 +10px → onNodePositionCommit 恰好 1 次', async () => {
    const onNodePositionCommit = vi.fn();
    const node = makeNode('a', 100, 200);
    const { container } = await renderICReady({
      nodes: [node],
      onNodePositionCommit,
    });

    const nodeEl = getNodeEl(container, 'a');

    act(() => {
      simulateDrag(nodeEl, { x: 200, y: 300 }, { x: 210, y: 310 });
    });

    expect(onNodePositionCommit).toHaveBeenCalledTimes(1);
    expect(onNodePositionCommit).toHaveBeenCalledWith('a', 110, 210);
  });

  it('K0.3-2: 位移 <8px → 无 onNodePositionCommit', async () => {
    const onNodePositionCommit = vi.fn();
    const node = makeNode('a', 100, 200);
    const { container } = await renderICReady({
      nodes: [node],
      onNodePositionCommit,
    });

    act(() => {
      simulateDrag(getNodeEl(container, 'a'), { x: 200, y: 300 }, { x: 204, y: 304 });
    });

    expect(onNodePositionCommit).not.toHaveBeenCalled();
  });

  it('K0.3-3: select-add 两次 click → onSelectionChange 末次 size=2', async () => {
    const onSelectionChange = vi.fn();
    const { container } = await renderICReady({
      nodes: [makeNode('a', 100, 100), makeNode('b', 300, 100)],
      clickSelectMode: 'select-add',
      onSelectionChange,
    });

    act(() => {
      simulateClick(getNodeEl(container, 'a'), { x: 200, y: 200 });
      simulateClick(getNodeEl(container, 'b'), { x: 400, y: 200 });
    });

    expect(onSelectionChange).toHaveBeenCalled();
    const last = onSelectionChange.mock.calls.at(-1)?.[0];
    expect(last?.nodeIds.size).toBe(2);
    expect(last?.nodeIds.has('a')).toBe(true);
    expect(last?.nodeIds.has('b')).toBe(true);
  });

  it('K0.3-10: drag 中 blur → 无 commit · cursor 清空', async () => {
    const onNodePositionCommit = vi.fn();
    const { container } = await renderICReady({
      nodes: [makeNode('a', 100, 200)],
      onNodePositionCommit,
    });

    const nodeEl = getNodeEl(container, 'a');
    document.body.style.cursor = 'grabbing';

    act(() => {
      simulateDragMove(nodeEl, { x: 200, y: 300 }, { x: 220, y: 320 });
      window.dispatchEvent(new Event('blur'));
    });

    expect(onNodePositionCommit).not.toHaveBeenCalled();
    expect(document.body.style.cursor).toBe('');
  });

  it('K0.3-12: mousedown prepare 后 blur → onDragStateChange(false) · 无 commit', async () => {
    const onNodePositionCommit = vi.fn();
    const onDragStateChange = vi.fn();
    const { container } = await renderICReady({
      nodes: [makeNode('a', 100, 200)],
      onNodePositionCommit,
      onDragStateChange,
    });

    const nodeEl = getNodeEl(container, 'a');

    act(() => {
      fireEvent.mouseDown(nodeEl, {
        clientX: 200,
        clientY: 300,
        button: 0,
        bubbles: true,
      });
      window.dispatchEvent(new Event('blur'));
    });

    expect(onNodePositionCommit).not.toHaveBeenCalled();
    expect(onDragStateChange).toHaveBeenCalledWith(false);
  });

  it('K0.3-11: 同 node 连拖 10 次 → 每次 1 次 commit', async () => {
    const onNodePositionCommit = vi.fn();
    let syncNodes = [makeNode('a', 100, 200)];

    function Host() {
      const [nodes, setNodes] = useState(syncNodes);
      return (
        <InfiniteCanvas
          edges={[]}
          nodes={nodes}
          onNodePositionCommit={(id, x, y) => {
            onNodePositionCommit(id, x, y);
            setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)));
          }}
          renderNode={({ node }) => (
            <div data-canvas-node data-node-id={node.id}>{node.id}</div>
          )}
          showZoomControls={false}
        />
      );
    }

    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Host />
      </div>,
    );
    await waitFor(() => {
      expect(container.querySelector('[data-canvas-node]')).toBeTruthy();
    });

    let x = 100;
    let y = 200;
    for (let i = 0; i < 10; i++) {
      act(() => {
        simulateDrag(getNodeEl(container, 'a'), { x: 200, y: 300 }, { x: 210, y: 310 });
      });
      x += 10;
      y += 10;
    }

    expect(onNodePositionCommit).toHaveBeenCalledTimes(10);
    expect(onNodePositionCommit).toHaveBeenLastCalledWith('a', x, y);
  });
});
