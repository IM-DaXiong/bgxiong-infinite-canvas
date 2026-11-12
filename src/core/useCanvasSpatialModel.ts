/**
 * useCanvasSpatialModel — IC 空间模型 hook（K2）
 *
 * 职责：
 * - nodesForSpatial：拖动中用冻结坐标 + dragPositions 替换节点位置
 * - contentBounds：计算内容包围盒（freeze 时使用冻结值）
 * - renderContentBounds：渲染用包围盒（拖动中使用冻结值）
 * - worldLayerOriginX/Y：世界层 div 偏移
 * - pan 补偿：scale < 1 时 contentBounds 变化 → pan 补偿
 * - postCommitFreeze release：父级 nodes 同步后释放 freeze
 *
 * §0.8: 壳层持有 Session Refs；本 hook 只读 drag 输入。
 */

import { useRef, useMemo, useCallback, useLayoutEffect, useEffect } from 'react';
import { log } from './diagnostics';
import type { CanvasNode, CanvasViewportChangeMeta } from '../types';
import { computeContentBounds, type ContentBounds } from './computeContentBounds';
import { applyDragPositionsToNodes } from './applyDragPositionsToNodes';
import { compensatePanForContentOriginShift } from '../utils/canvasMath';
import type { PostCommitFreeze, DragState } from './types';

export interface UseCanvasSpatialModelParams<T> {
  nodes: CanvasNode<T>[];
  dragPositions: Record<string, { x: number; y: number }>;
  draggingId: string | null;
  dragSessionActive: boolean;
  dragStateRef: React.RefObject<DragState | null>;
  frozenPositionsRef: React.MutableRefObject<Map<string, { x: number; y: number }>>;
  frozenContentBoundsRef: React.MutableRefObject<ContentBounds | null>;
  postCommitFreezeRef: React.MutableRefObject<PostCommitFreeze | null>;
  scaleRef: React.RefObject<number>;
  panRef: React.RefObject<{ x: number; y: number }>;
  panTo: (x: number, y: number, notify?: 'pan' | 'immediate', meta?: CanvasViewportChangeMeta) => void;
  setDragPositions: React.Dispatch<React.SetStateAction<Record<string, { x: number; y: number }>>>;
}

export interface UseCanvasSpatialModelResult<T> {
  nodesForSpatial: CanvasNode<T>[];
  contentBounds: ContentBounds;
  renderContentBounds: ContentBounds;
  worldLayerOriginX: number;
  worldLayerOriginY: number;
  isNodeDragActive: boolean;
  isPostCommitFrozen: boolean;
}

export function useCanvasSpatialModel<T>(params: UseCanvasSpatialModelParams<T>): UseCanvasSpatialModelResult<T> {
  const {
    nodes,
    dragPositions,
    draggingId,
    dragSessionActive,
    dragStateRef,
    frozenPositionsRef,
    frozenContentBoundsRef,
    postCommitFreezeRef,
    scaleRef,
    panRef,
    panTo,
    setDragPositions,
  } = params;

  // ===== nodesForSpatial =====
  // Live drag: keep base node array (geometry overlay is dragPositions). Freeze still remaps.
  const nodesForSpatial = useMemo(() => {
    const freeze = postCommitFreezeRef.current;
    const liveDrag = dragStateRef.current !== null;
    if (liveDrag && !freeze) {
      return nodes;
    }
    return applyDragPositionsToNodes(nodes, {
      dragPositions: liveDrag ? {} : dragPositions,
      frozenPositions: frozenPositionsRef.current,
      freezePositions: freeze?.positions,
      isDragSessionLive: liveDrag,
    });
  }, [nodes, dragPositions, draggingId, dragStateRef, frozenPositionsRef, postCommitFreezeRef]);

  // ===== contentBounds =====
  const contentBounds = useMemo(() => {
    const freeze = postCommitFreezeRef.current;
    if (freeze) return freeze.contentBounds;
    if (dragStateRef.current !== null && frozenContentBoundsRef.current) {
      return frozenContentBoundsRef.current;
    }
    return computeContentBounds(nodes, null);
  }, [nodes, nodesForSpatial, postCommitFreezeRef, dragStateRef, frozenContentBoundsRef, draggingId, dragSessionActive]);

  // ===== pan 补偿 =====
  const prevContentBoundsRef = useRef(contentBounds);
  const hadNonemptyNodesRef = useRef(nodes.length > 0);

  const isDefaultEmptyContentBounds = useCallback(
    (b: ContentBounds) => b.minX === 0 && b.minY === 0 && b.maxX === 400 && b.maxY === 300,
    [],
  );

  useLayoutEffect(() => {
    if (dragStateRef.current !== null || postCommitFreezeRef.current !== null) {
      prevContentBoundsRef.current = contentBounds;
      hadNonemptyNodesRef.current = nodes.length > 0;
      return;
    }
    const prev = prevContentBoundsRef.current;
    const next = contentBounds;
    const nodeCount = nodes.length;
    if (
      nodeCount > 0 &&
      (!hadNonemptyNodesRef.current || isDefaultEmptyContentBounds(prev))
    ) {
      prevContentBoundsRef.current = next;
      hadNonemptyNodesRef.current = true;
      return;
    }
    const scale = scaleRef.current > 0 ? scaleRef.current : 1;
    const shifted = compensatePanForContentOriginShift({
      prevMinX: prev.minX,
      prevMinY: prev.minY,
      nextMinX: next.minX,
      nextMinY: next.minY,
      scale,
      panX: panRef.current.x,
      panY: panRef.current.y,
    });
    if (Math.abs(shifted.dx) < 1e-6 && Math.abs(shifted.dy) < 1e-6) {
      prevContentBoundsRef.current = next;
      hadNonemptyNodesRef.current = nodeCount > 0;
      return;
    }
    if (shifted.applied) {
      log("InfiniteCanvasPanCompensate", "content_bounds_origin_shift", {
        scale,
        dx: shifted.dx,
        dy: shifted.dy,
        k: 1 - scale,
        panBefore: { x: panRef.current.x, y: panRef.current.y },
        panAfter: { x: shifted.panX, y: shifted.panY },
        prevBounds: { minX: prev.minX, minY: prev.minY },
        nextBounds: { minX: next.minX, minY: next.minY },
      });
      // Structural origin changes must reach the host in the same commit.
      panTo(shifted.panX, shifted.panY, 'immediate', { source: "system", kind: "correction" });
    } else {
      log("InfiniteCanvasPanCompensate", "content_bounds_origin_shift_skipped_at_scale_1", {
        scale,
        dx: shifted.dx,
        dy: shifted.dy,
        prevBounds: { minX: prev.minX, minY: prev.minY },
        nextBounds: { minX: next.minX, minY: next.minY },
      });
    }
    prevContentBoundsRef.current = next;
    hadNonemptyNodesRef.current = nodeCount > 0;
  }, [contentBounds, panTo, panRef, scaleRef, nodes.length, isDefaultEmptyContentBounds, dragStateRef, postCommitFreezeRef]);

  // ===== worldLayerOrigin =====
  const isNodeDragActive = dragSessionActive || dragStateRef.current !== null;
  const isPostCommitFrozen = postCommitFreezeRef.current !== null;

  const worldLayerOriginX =
    dragStateRef.current !== null
      ? (frozenContentBoundsRef.current?.minX ?? contentBounds.minX)
      : contentBounds.minX;
  const worldLayerOriginY =
    dragStateRef.current !== null
      ? (frozenContentBoundsRef.current?.minY ?? contentBounds.minY)
      : contentBounds.minY;

  // ===== renderContentBounds =====
  const renderContentBounds = isPostCommitFrozen
    ? postCommitFreezeRef.current!.contentBounds
    : isNodeDragActive
      ? (frozenContentBoundsRef.current ?? contentBounds)
      : contentBounds;

  // ===== postCommitFreeze release =====
  useEffect(() => {
    const freeze = postCommitFreezeRef.current;
    if (!freeze) return;
    const eps = 0.01;
    if (Date.now() - freeze.armedAtMs < 16) return;
    let allSynced = true;
    for (const [id, p] of Object.entries(freeze.positions)) {
      const n = nodes.find((x) => x.id === id);
      if (!n) continue;
      if (Math.abs(n.x - p.x) > eps || Math.abs(n.y - p.y) > eps) {
        allSynced = false;
        break;
      }
    }
    if (allSynced) {
      const s = scaleRef.current > 0 ? scaleRef.current : 1;
      if (s < 0.999) {
        try {
          console.log("[InfiniteCanvasFreeze] release (parent nodes synced)", {
            scale: s,
            frozenMinX: freeze.contentBounds.minX,
            frozenMinY: freeze.contentBounds.minY,
            frozenCount: Object.keys(freeze.positions).length,
            frozenHeldMs: Date.now() - freeze.armedAtMs,
          });
        } catch {
          /* ignore */
        }
      }
      postCommitFreezeRef.current = null;
      setDragPositions({});
    } else if (
      dragStateRef.current === null &&
      !dragSessionActive &&
      Date.now() - freeze.armedAtMs > 32
    ) {
      postCommitFreezeRef.current = null;
      // A stale parent render is not an acknowledgement of the commit. Release
      // the bounds freeze, but keep the endpoint overlay until the parent
      // positions catch up (useCanvasNodeDrag owns that per-node cleanup).
      setDragPositions(previous => ({ ...previous }));
    }
  }, [nodes, postCommitFreezeRef, scaleRef, dragStateRef, dragSessionActive, setDragPositions]);

  return {
    nodesForSpatial,
    contentBounds,
    renderContentBounds,
    worldLayerOriginX,
    worldLayerOriginY,
    isNodeDragActive,
    isPostCommitFrozen,
  };
}
