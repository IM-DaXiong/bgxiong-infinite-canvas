/**
 * useCanvasLayeredDragWindowing — P3 方案 D：拖拽 windowed + 分层 force mount
 */

import { useMemo, type MutableRefObject } from 'react';
import type { CanvasNode } from '../types';
import {
  CANVAS_LAYERED_DRAG_NEIGHBOR_MARGIN_PX,
  CANVAS_PERF_LAYERED_DRAG_MOUNT,
} from '../constants';
import {
  computeLayeredDragForceMountIds,
  mergeWindowedNodesWithPinned,
  resolveDragParticipantIds,
} from './computeLayeredDragMountPlan';

interface DragStateSlice {
  isMulti: boolean;
  originMultiPositions: Record<string, { x: number; y: number }>;
}

export interface UseCanvasLayeredDragWindowingParams<T> {
  pinnedNodeIds?: ReadonlySet<string>;
  hostSizeReady: boolean;
  dragSessionActive: boolean;
  draggingId: string | null;
  dragPositions: Record<string, { x: number; y: number }>;
  dragStateRef: MutableRefObject<DragStateSlice | null>;
  nodesForSpatial: CanvasNode<T>[];
  visibleNodes: CanvasNode<T>[];
  visibleIds: Set<string>;
  frozenPositions: Map<string, { x: number; y: number }>;
  queryNeighborIds?: (box: { minX: number; minY: number; maxX: number; maxY: number }) => readonly string[];
  liveNodeById?: ReadonlyMap<string, CanvasNode<T>>;
}

export interface UseCanvasLayeredDragWindowingResult<T> {
  bypassWindowing: boolean;
  layeredDragMount: boolean;
  dragParticipantIds: Set<string>;
  layeredDragForceMountIds: Set<string>;
  visibleIdsEffective: Set<string>;
  visibleNodesArray: CanvasNode<T>[];
}

export function useCanvasLayeredDragWindowing<T>(
  params: UseCanvasLayeredDragWindowingParams<T>,
): UseCanvasLayeredDragWindowingResult<T> {
  const {
    pinnedNodeIds,
    hostSizeReady,
    dragSessionActive,
    draggingId,
    dragPositions,
    dragStateRef,
    nodesForSpatial,
    visibleNodes,
    visibleIds,
    frozenPositions,
    queryNeighborIds,
    liveNodeById,
  } = params;

  const legacyDragBypassWindowing =
    !CANVAS_PERF_LAYERED_DRAG_MOUNT && (dragSessionActive || draggingId !== null);
  const bypassWindowing = legacyDragBypassWindowing;
  const layeredDragMount =
    CANVAS_PERF_LAYERED_DRAG_MOUNT && (dragSessionActive || draggingId !== null);

  const dragParticipantIds = useMemo(() => {
    const multiOriginIds = dragStateRef.current?.isMulti
      ? Object.keys(dragStateRef.current.originMultiPositions)
      : [];
    return resolveDragParticipantIds({
      draggingId,
      dragSessionActive,
      dragPositionIds: Object.keys(dragPositions),
      multiOriginIds,
    });
  }, [draggingId, dragSessionActive, dragPositions, dragStateRef]);

  const dragSpatialNodes = useMemo(() => {
    if (queryNeighborIds) {
      const rects: Array<{ id: string; x: number; y: number; width: number; height: number }> = [];
      for (const id of dragParticipantIds) {
        const n = liveNodeById?.get(id) ?? nodesForSpatial.find((x) => x.id === id);
        if (!n) continue;
        rects.push({ id: n.id, x: n.x, y: n.y, width: n.width, height: n.height });
      }
      return rects;
    }
    return nodesForSpatial.map((n) => ({
      id: n.id,
      x: n.x,
      y: n.y,
      width: n.width,
      height: n.height,
    }));
  }, [nodesForSpatial, queryNeighborIds, liveNodeById, dragParticipantIds]);

  const dragPositionById = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    const source = queryNeighborIds ? dragSpatialNodes : nodesForSpatial;
    for (const n of source) {
      const pos = dragPositions[n.id] ?? frozenPositions.get(n.id) ?? { x: n.x, y: n.y };
      m.set(n.id, pos);
    }
    return m;
  }, [nodesForSpatial, dragPositions, frozenPositions, queryNeighborIds, dragSpatialNodes]);

  const layeredDragForceMountIds = useMemo(() => {
    if (!layeredDragMount) return new Set<string>();
    return computeLayeredDragForceMountIds({
      participantIds: dragParticipantIds,
      nodes: dragSpatialNodes,
      positionById: dragPositionById,
      neighborMarginWorldPx: CANVAS_LAYERED_DRAG_NEIGHBOR_MARGIN_PX,
      queryIds: queryNeighborIds,
    });
  }, [layeredDragMount, dragParticipantIds, dragSpatialNodes, dragPositionById, queryNeighborIds]);

  const mountedIds = useMemo(() => new Set([
    ...(pinnedNodeIds ?? []),
    ...(layeredDragMount ? layeredDragForceMountIds : []),
  ]), [pinnedNodeIds, layeredDragMount, layeredDragForceMountIds]);
  const visibleIdsEffective = useMemo(() => {
    if (!hostSizeReady) return new Set<string>();
    if (bypassWindowing) return new Set(nodesForSpatial.map((n) => n.id));
    const ids = new Set(visibleIds);
    for (const id of mountedIds) ids.add(id);
    return ids;
  }, [hostSizeReady, bypassWindowing, nodesForSpatial, visibleIds, mountedIds]);

  const visibleNodesArray = useMemo(() => {
    // The root measures itself on mount. Its unmeasured viewport has no drawable nodes yet.
    if (!hostSizeReady) return [];
    if (bypassWindowing) return nodesForSpatial;
    if (mountedIds.size) {
      return mergeWindowedNodesWithPinned(
        visibleNodes,
        nodesForSpatial,
        mountedIds,
        liveNodeById,
      );
    }
    return visibleNodes;
  }, [
    hostSizeReady,
    bypassWindowing,
    nodesForSpatial,
    visibleNodes,
    mountedIds,
    liveNodeById,
  ]);

  return {
    bypassWindowing,
    layeredDragMount,
    dragParticipantIds,
    layeredDragForceMountIds,
    visibleIdsEffective,
    visibleNodesArray,
  };
}
