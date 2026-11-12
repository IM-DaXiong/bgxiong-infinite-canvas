/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useCanvasNodeMount } from '../useCanvasNodeMount';
import type { CanvasNode } from '../../types';

const node = (id: string): CanvasNode<null> => ({
  id,
  x: 0,
  y: 0,
  width: 100,
  height: 80,
  data: null,
});

describe('useCanvasNodeMount layered drag', () => {
  it('空→非空首次填充种子全部 id，layered 下亦无 placeholder 闪帧', () => {
    const visible = [node('a'), node('b'), node('c')];
    const { result } = renderHook(() =>
      useCanvasNodeMount({
        nodes: visible,
        visibleNodesArray: visible,
        bypassWindowingForDrag: false,
        layeredDragMount: true,
        forceFullMountIds: new Set(['a']),
      }),
    );

    const byId = Object.fromEntries(
      result.current.nodesWithPlaceholder.map((e) => [e.node.id, e.placeholder]),
    );
    expect(byId).toEqual({ a: false, b: false, c: false });
  });

  it('非 shrink 真替换 reset 后，layered 仅 force 节点非 placeholder', () => {
    const first = [node('a'), node('b'), node('c')];
    const { result, rerender } = renderHook(
      (props: Parameters<typeof useCanvasNodeMount>[0]) => useCanvasNodeMount(props),
      {
        initialProps: {
          nodes: first,
          visibleNodesArray: first,
          bypassWindowingForDrag: false,
          layeredDragMount: false,
          forceFullMountIds: new Set<string>(),
        },
      },
    );

    act(() => {
      rerender({
        nodes: first,
        visibleNodesArray: first,
        bypassWindowingForDrag: false,
        layeredDragMount: false,
        forceFullMountIds: new Set<string>(),
      });
    });

    const replaced = [node('d'), node('e'), node('f')];
    act(() => {
      rerender({
        nodes: replaced,
        visibleNodesArray: replaced,
        bypassWindowingForDrag: false,
        layeredDragMount: true,
        forceFullMountIds: new Set(['d']),
      });
    });

    const byId = Object.fromEntries(
      result.current.nodesWithPlaceholder.map((e) => [e.node.id, e.placeholder]),
    );
    expect(byId).toEqual({ d: false, e: true, f: true });
  });

  it('keeps full mount for already-mounted non-force nodes during layered drag', () => {
    const visible = [node('a'), node('b'), node('c')];
    const { result, rerender } = renderHook(
      (props: Parameters<typeof useCanvasNodeMount>[0]) => useCanvasNodeMount(props),
      {
        initialProps: {
          nodes: visible,
          visibleNodesArray: visible,
          bypassWindowingForDrag: false,
          layeredDragMount: false,
          forceFullMountIds: new Set<string>(),
        },
      },
    );

    act(() => {
      rerender({
        nodes: visible,
        visibleNodesArray: visible,
        bypassWindowingForDrag: false,
        layeredDragMount: false,
        forceFullMountIds: new Set<string>(),
      });
    });

    expect(result.current.mountedIds.has('a')).toBe(true);
    expect(result.current.mountedIds.has('b')).toBe(true);
    expect(result.current.mountedIds.has('c')).toBe(true);

    act(() => {
      rerender({
        nodes: visible,
        visibleNodesArray: visible,
        bypassWindowingForDrag: false,
        layeredDragMount: true,
        forceFullMountIds: new Set(['a']),
      });
    });

    const byId = Object.fromEntries(
      result.current.nodesWithPlaceholder.map((e) => [e.node.id, e.placeholder]),
    );
    expect(byId).toEqual({ a: false, b: false, c: false });
  });

  it('legacy bypass mounts all nodes without placeholder', () => {
    const visible = [node('a'), node('b')];
    const { result } = renderHook(() =>
      useCanvasNodeMount({
        nodes: visible,
        visibleNodesArray: visible,
        bypassWindowingForDrag: true,
        layeredDragMount: false,
        forceFullMountIds: new Set(),
      }),
    );

    expect(result.current.nodesWithPlaceholder.every((e) => !e.placeholder)).toBe(true);
  });

  it('id 集增长时旧瓦片保持非 placeholder（INV-IC-MOUNT-GROW）', () => {
    const two = [node('a'), node('b')];
    const { result, rerender } = renderHook(
      (props: Parameters<typeof useCanvasNodeMount>[0]) => useCanvasNodeMount(props),
      {
        initialProps: {
          nodes: two,
          visibleNodesArray: two,
          bypassWindowingForDrag: false,
          layeredDragMount: false,
          forceFullMountIds: new Set<string>(),
        },
      },
    );

    act(() => {
      rerender({
        nodes: two,
        visibleNodesArray: two,
        bypassWindowingForDrag: false,
        layeredDragMount: false,
        forceFullMountIds: new Set<string>(),
      });
    });
    expect(result.current.mountedIds).toEqual(new Set(['a', 'b']));

    const three = [node('a'), node('b'), node('c')];
    act(() => {
      rerender({
        nodes: three,
        visibleNodesArray: three,
        bypassWindowingForDrag: false,
        layeredDragMount: false,
        forceFullMountIds: new Set<string>(),
      });
    });

    expect(result.current.mountedIds.has('a')).toBe(true);
    expect(result.current.mountedIds.has('b')).toBe(true);
    const byId = Object.fromEntries(
      result.current.nodesWithPlaceholder.map((e) => [e.node.id, e.placeholder]),
    );
    expect(byId.a).toBe(false);
    expect(byId.b).toBe(false);
  });

  it('删图收缩时 prune mountedIds，剩余瓦片保持非 placeholder', () => {
    const three = [node('a'), node('b'), node('c')];
    const { result, rerender } = renderHook(
      (props: Parameters<typeof useCanvasNodeMount>[0]) => useCanvasNodeMount(props),
      {
        initialProps: {
          nodes: three,
          visibleNodesArray: three,
          bypassWindowingForDrag: false,
          layeredDragMount: false,
          forceFullMountIds: new Set<string>(),
        },
      },
    );

    act(() => {
      rerender({
        nodes: three,
        visibleNodesArray: three,
        bypassWindowingForDrag: false,
        layeredDragMount: false,
        forceFullMountIds: new Set<string>(),
      });
    });
    expect(result.current.mountedIds).toEqual(new Set(['a', 'b', 'c']));

    const two = [node('a'), node('c')];
    act(() => {
      rerender({
        nodes: two,
        visibleNodesArray: two,
        bypassWindowingForDrag: false,
        layeredDragMount: false,
        forceFullMountIds: new Set<string>(),
      });
    });

    expect(result.current.mountedIds).toEqual(new Set(['a', 'c']));
    const byId = Object.fromEntries(
      result.current.nodesWithPlaceholder.map((e) => [e.node.id, e.placeholder]),
    );
    expect(byId).toEqual({ a: false, c: false });
  });

  it('空→非空首次填充同步种子 mountedIds，无 placeholder 闪帧', () => {
    const { result, rerender } = renderHook(
      (props: Parameters<typeof useCanvasNodeMount>[0]) => useCanvasNodeMount(props),
      {
        initialProps: {
          nodes: [] as CanvasNode<null>[],
          visibleNodesArray: [] as CanvasNode<null>[],
          bypassWindowingForDrag: false,
          layeredDragMount: false,
          forceFullMountIds: new Set<string>(),
        },
      },
    );

    expect(result.current.mountedIds.size).toBe(0);

    const filled = [node('a'), node('b')];
    act(() => {
      rerender({
        nodes: filled,
        visibleNodesArray: filled,
        bypassWindowingForDrag: false,
        layeredDragMount: false,
        forceFullMountIds: new Set<string>(),
      });
    });

    expect(result.current.mountedIds).toEqual(new Set(['a', 'b']));
    expect(result.current.nodesWithPlaceholder.every((e) => !e.placeholder)).toBe(true);
  });
});
