/**
 * InfiniteCanvas 测试脚手架（K0.3）
 *
 * 最小 mount IC：mock renderNode 返回带 data-node-id 的 div；
 * 可控 nodes / viewport。
 *
 * 依赖：@testing-library/react + fireEvent
 */

import React, { useRef, useState, useCallback } from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { InfiniteCanvas } from '../../InfiniteCanvas';
import type { CanvasNode, CanvasViewport, InfiniteCanvasProps, WorldPosition } from '../../types';

/** jsdom 无 ResizeObserver — IC compose 依赖 hostSize */
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    private readonly cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
      this.cb = cb;
    }
    observe(el: Element) {
      Object.defineProperty(el, 'clientWidth', { configurable: true, value: 800 });
      Object.defineProperty(el, 'clientHeight', { configurable: true, value: 600 });
      (el as HTMLElement).getBoundingClientRect = () =>
        ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
      this.cb(
        [{
          target: el,
          contentRect: { width: 800, height: 600, x: 0, y: 0, top: 0, left: 0, bottom: 600, right: 800, toJSON: () => ({}) },
        } as ResizeObserverEntry],
        this,
      );
    }
    disconnect() { /* noop */ }
    unobserve() { /* noop */ }
  } as typeof ResizeObserver;
}

/** 创建测试用节点 */
export function makeNode(id: string, x: number, y: number, w = 100, h = 100): CanvasNode {
  return { id, x, y, width: w, height: h, data: null };
}

/** 默认测试视口 */
export const DEFAULT_VIEWPORT: CanvasViewport = { panX: 0, panY: 0, scale: 1 };

/** 渲染 IC 的最小 props */
export function makeTestProps(overrides: Partial<InfiniteCanvasProps> = {}): InfiniteCanvasProps {
  return {
    edges: [],
    nodes: [],
    renderNode: ({ node }) => (
      <div data-canvas-node data-node-id={node.id} style={{ width: node.width, height: node.height }}>
        {node.id}
      </div>
    ),
    ...overrides,
  };
}

/**
 * mount IC 并返回常用工具。
 */
export function renderIC(overrides: Partial<InfiniteCanvasProps> = {}) {
  const props = makeTestProps(overrides);
  const result = render(
    <div style={{ width: 800, height: 600 }}>
      <InfiniteCanvas {...props} />
    </div>,
  );
  act(() => {
    /* flush ResizeObserver effect → hostSize + node mount */
  });
  return { ...result, props };
}

/** 受控 IC：可选同步 commit 到 nodes state（K0.3-8/11） */
export function ControlledInfiniteCanvas(
  props: Partial<InfiniteCanvasProps> & {
    initialNodes: CanvasNode[];
    syncCommits?: boolean;
  },
) {
  const { initialNodes, syncCommits = true, onNodePositionCommit, onAllNodePositionsCommit, renderNode, ...rest } = props;
  const [nodes, setNodes] = useState(initialNodes);
  const syncRef = useRef(syncCommits);
  syncRef.current = syncCommits;

  const defaultRenderNode = useCallback(
    ({ node }: { node: CanvasNode }) => (
      <div data-canvas-node data-node-id={node.id} style={{ width: node.width, height: node.height }}>
        {node.id}
      </div>
    ),
    [],
  );

  const applyPositions = useCallback((positions: Record<string, WorldPosition>) => {
    setNodes((prev) =>
      prev.map((n) => {
        const p = positions[n.id];
        return p ? { ...n, x: p.x, y: p.y } : n;
      }),
    );
  }, []);

  return (
    <InfiniteCanvas
      edges={[]}
      {...rest}
      nodes={nodes}
      renderNode={renderNode ?? defaultRenderNode}
      onNodePositionCommit={(id, x, y) => {
        onNodePositionCommit?.(id, x, y);
        if (syncRef.current) {
          setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)));
        }
      }}
      onAllNodePositionsCommit={(positions) => {
        onAllNodePositionsCommit?.(positions);
        if (syncRef.current) applyPositions(positions);
      }}
    />
  );
}

export function renderControlledIC(
  props: Partial<InfiniteCanvasProps> & { initialNodes: CanvasNode[]; syncCommits?: boolean },
) {
  const result = render(
    <div style={{ width: 800, height: 600 }}>
      <ControlledInfiniteCanvas {...props} />
    </div>,
  );
  act(() => { /* flush ResizeObserver */ });
  return result;
}

export async function renderControlledICReady(
  props: Partial<InfiniteCanvasProps> & { initialNodes: CanvasNode[]; syncCommits?: boolean },
) {
  const out = renderControlledIC(props);
  await waitFor(() => {
    expect(out.container.querySelector('[data-canvas-node]')).toBeTruthy();
  });
  return out;
}

export function getNodeEl(container: HTMLElement, nodeId: string): HTMLElement {
  const el = container.querySelector(`[data-canvas-node][data-node-id="${nodeId}"]`) as HTMLElement | null;
  if (!el) throw new Error(`node ${nodeId} not found`);
  return el;
}

/** 世界层 div（含 left/top + scale transform） */
export function getWorldLayer(container: HTMLElement): HTMLElement {
  const el = container.querySelector('div[style*="transform-origin: 0 0"]') as HTMLElement | null;
  if (!el) throw new Error('world layer not found');
  return el;
}

export function parseTranslate3d(el: HTMLElement): { x: number; y: number } {
  const m = el.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/);
  return { x: Number(m?.[1] ?? 0), y: Number(m?.[2] ?? 0) };
}

export function parseWorldLayerOrigin(el: HTMLElement): { left: number; top: number } {
  return {
    left: parseFloat(el.style.left || '0'),
    top: parseFloat(el.style.top || '0'),
  };
}

/** renderIC + 等待节点挂载到 DOM */
export async function renderICReady(overrides: Partial<InfiniteCanvasProps> = {}) {
  const out = renderIC(overrides);
  await waitFor(() => {
    expect(out.container.querySelector('[data-canvas-node]')).toBeTruthy();
  });
  return out;
}

/**
 * 模拟拖拽至 endClient 但不 mouseup（K0.3-5 flushSync 跟手）
 */
export function simulateDragMove(
  el: HTMLElement,
  startClient: { x: number; y: number },
  endClient: { x: number; y: number },
  steps = 5,
) {
  fireEvent.mouseDown(el, {
    clientX: startClient.x,
    clientY: startClient.y,
    button: 0,
    bubbles: true,
  });

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    fireEvent.mouseMove(document, {
      clientX: startClient.x + (endClient.x - startClient.x) * t,
      clientY: startClient.y + (endClient.y - startClient.y) * t,
      bubbles: true,
    });
  }
}

/**
 * 模拟拖拽序列：mousedown → mousemove → mouseup
 */
export function simulateDrag(
  el: HTMLElement,
  startClient: { x: number; y: number },
  endClient: { x: number; y: number },
  steps = 5,
) {
  simulateDragMove(el, startClient, endClient, steps);
  fireEvent.mouseUp(el, {
    clientX: endClient.x,
    clientY: endClient.y,
    button: 0,
    bubbles: true,
  });
}

/**
 * 模拟单击（mousedown → mouseup，无显著位移）。
 */
export function simulateClick(
  el: HTMLElement,
  client: { x: number; y: number },
) {
  fireEvent.mouseDown(el, {
    clientX: client.x,
    clientY: client.y,
    button: 0,
    bubbles: true,
  });
  fireEvent.mouseUp(el, {
    clientX: client.x,
    clientY: client.y,
    button: 0,
    bubbles: true,
  });
}

/**
 * 模拟双击（两次快速单击 + dblclick）。
 */
export function simulateDoubleClick(
  el: HTMLElement,
  client: { x: number; y: number },
) {
  simulateClick(el, client);
  simulateClick(el, client);
  fireEvent.doubleClick(el, {
    clientX: client.x,
    clientY: client.y,
  });
}
