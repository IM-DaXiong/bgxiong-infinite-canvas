/**
 * useCanvasNodeMount — 虚拟化 mount gate（K7.1 + P3 分层拖拽）
 */

import { useRef, useState, useMemo, useLayoutEffect } from 'react';
import { isCanvasTileDeleteWindow } from '../core/hostServices';
import { log } from '../core/diagnostics';
import type { CanvasNode } from '../types';
import { reconcileCanvasMountedIds } from './reconcileCanvasMountedIds';

export interface UseCanvasNodeMountParams<T> {
  nodes: CanvasNode<T>[];
  visibleNodesArray: CanvasNode<T>[];
  /** legacy：拖拽时全量 mount（CANVAS_PERF_LAYERED_DRAG_MOUNT=false） */
  bypassWindowingForDrag: boolean;
  /** P3 方案 D：拖拽中 windowed + 强制 full mount 集 */
  layeredDragMount: boolean;
  forceFullMountIds: ReadonlySet<string>;
}

export interface UseCanvasNodeMountResult<T> {
  mountedIds: Set<string>;
  nodesWithPlaceholder: Array<{ node: CanvasNode<T>; placeholder: boolean }>;
}

export function useCanvasNodeMount<T>(params: UseCanvasNodeMountParams<T>): UseCanvasNodeMountResult<T> {
  const {
    nodes,
    visibleNodesArray,
    bypassWindowingForDrag,
    layeredDragMount,
    forceFullMountIds,
  } = params;

  const [mountedIds, setMountedIds] = useState<Set<string>>(new Set());
  const prevNodeIdSetRef = useRef<Set<string>>(new Set());

  const nodesKeyChanged = useMemo(() => {
    const next = new Set(nodes.map((n) => n.id));
    const prev = prevNodeIdSetRef.current;
    if (next.size !== prev.size) return true;
    for (const id of next) {
      if (!prev.has(id)) return true;
    }
    return false;
  }, [nodes]);

  const pendingMountIds = useMemo(() => {
    if (bypassWindowingForDrag) return new Set<string>();
    if (layeredDragMount) {
      const pending = new Set<string>();
      for (const node of visibleNodesArray) {
        if (forceFullMountIds.has(node.id) && !mountedIds.has(node.id)) {
          pending.add(node.id);
        }
      }
      return pending;
    }
    const pending = new Set<string>();
    for (const node of visibleNodesArray) {
      if (!mountedIds.has(node.id)) pending.add(node.id);
    }
    return pending;
  }, [visibleNodesArray, mountedIds, bypassWindowingForDrag, layeredDragMount, forceFullMountIds]);

  const nodesWithPlaceholder = useMemo(() => {
    if (bypassWindowingForDrag) {
      return visibleNodesArray.map((node) => ({ node, placeholder: false as const }));
    }
    if (layeredDragMount) {
      return visibleNodesArray.map((node) => ({
        node,
        placeholder: !forceFullMountIds.has(node.id) && !mountedIds.has(node.id),
      }));
    }
    const result: Array<{ node: CanvasNode<T>; placeholder: boolean }> = [];
    for (const node of visibleNodesArray) {
      result.push({ node, placeholder: !mountedIds.has(node.id) });
    }
    return result;
  }, [visibleNodesArray, bypassWindowingForDrag, layeredDragMount, forceFullMountIds, mountedIds]);

  useLayoutEffect(() => {
    if (pendingMountIds.size === 0 || bypassWindowingForDrag) return;
    setMountedIds((prev) => {
      const next = new Set(prev);
      for (const id of pendingMountIds) next.add(id);
      return next.size !== prev.size ? next : prev;
    });
  }, [pendingMountIds, bypassWindowingForDrag]);

  useLayoutEffect(() => {
    const nextIdSet = new Set(nodes.map((n) => n.id));
    if (nodesKeyChanged && !bypassWindowingForDrag) {
      const prevIdSet = prevNodeIdSetRef.current;
      setMountedIds((prev) => {
        const { mounted, kind } = reconcileCanvasMountedIds({
          prevIdSet,
          nextIdSet,
          prevMounted: prev,
        });
        if (isCanvasTileDeleteWindow()) {
          const event =
            kind === "shrink_prune"
              ? "mount_shrink_prune"
              : kind === "first_fill_seed"
                ? "mount_first_fill_seed"
                : kind === "grow_keep"
                  ? "mount_grow_keep"
                  : "mount_intersect_prune";
          log("CANVAS_TILE_DELETE", event, {
            prevCount: prevIdSet.size,
            nextCount: nextIdSet.size,
            mountedCount: mounted.size,
          });
        }
        if (mounted.size === prev.size) {
          let same = true;
          for (const id of mounted) {
            if (!prev.has(id)) {
              same = false;
              break;
            }
          }
          if (same) return prev;
        }
        return mounted;
      });
    }
    prevNodeIdSetRef.current = nextIdSet;
  }, [nodes, nodesKeyChanged, bypassWindowingForDrag]);

  return { mountedIds, nodesWithPlaceholder };
}
