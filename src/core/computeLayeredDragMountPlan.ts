/**
 * computeLayeredDragMountPlan — P3 方案 D：拖拽分层挂载纯函数
 *
 * 拖拽中仍 windowed；参与者 + 邻居强制 full mount，其余走 placeholder。
 */

import type { CanvasNode } from '../types';

export interface SpatialNodeRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function aabbIntersects(
  a: { minX: number; minY: number; maxX: number; maxY: number },
  b: { minX: number; minY: number; maxX: number; maxY: number },
): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}

/** 当前拖拽参与者（含多选 origin 集与 dragPositions 键） */
export function resolveDragParticipantIds(input: {
  draggingId: string | null;
  dragSessionActive: boolean;
  dragPositionIds: string[];
  multiOriginIds: string[];
}): Set<string> {
  if (!input.dragSessionActive && input.draggingId === null) return new Set();
  const ids = new Set<string>();
  if (input.draggingId) ids.add(input.draggingId);
  for (const id of input.dragPositionIds) ids.add(id);
  for (const id of input.multiOriginIds) ids.add(id);
  return ids;
}

/** 与 seed 包围盒（含 margin）相交的节点 id（不含 seed 自身） */
export function computeNeighborNodeIds(
  seedIds: ReadonlySet<string>,
  nodes: SpatialNodeRect[],
  positionById: ReadonlyMap<string, { x: number; y: number }>,
  marginWorldPx: number,
  queryIds?: (box: { minX: number; minY: number; maxX: number; maxY: number }) => readonly string[],
): Set<string> {
  const neighbors = new Set<string>();
  if (seedIds.size === 0 || marginWorldPx <= 0) return neighbors;

  const sizeById = new Map(nodes.map((n) => [n.id, n]));

  for (const seedId of seedIds) {
    const node = sizeById.get(seedId);
    if (!node) continue;
    const pos = positionById.get(seedId) ?? { x: node.x, y: node.y };
    const seedBox = {
      minX: pos.x - marginWorldPx,
      minY: pos.y - marginWorldPx,
      maxX: pos.x + node.width + marginWorldPx,
      maxY: pos.y + node.height + marginWorldPx,
    };
    if (queryIds) {
      for (const id of queryIds(seedBox)) {
        if (!seedIds.has(id)) neighbors.add(id);
      }
      continue;
    }
    for (const other of nodes) {
      if (seedIds.has(other.id)) continue;
      const op = positionById.get(other.id) ?? { x: other.x, y: other.y };
      const otherBox = {
        minX: op.x,
        minY: op.y,
        maxX: op.x + other.width,
        maxY: op.y + other.height,
      };
      if (aabbIntersects(seedBox, otherBox)) neighbors.add(other.id);
    }
  }
  return neighbors;
}

export function computeLayeredDragForceMountIds(input: {
  participantIds: ReadonlySet<string>;
  nodes: SpatialNodeRect[];
  positionById: ReadonlyMap<string, { x: number; y: number }>;
  neighborMarginWorldPx: number;
  queryIds?: (box: { minX: number; minY: number; maxX: number; maxY: number }) => readonly string[];
}): Set<string> {
  const force = new Set(input.participantIds);
  for (const id of computeNeighborNodeIds(
    input.participantIds,
    input.nodes,
    input.positionById,
    input.neighborMarginWorldPx,
    input.queryIds,
  )) {
    force.add(id);
  }
  return force;
}

/** 将 window 外但必须 full mount 的节点并入 visible 列表 */
export function mergeWindowedNodesWithPinned<T>(
  windowedNodes: CanvasNode<T>[],
  allNodes: CanvasNode<T>[],
  pinnedIds: ReadonlySet<string>,
  nodeById?: ReadonlyMap<string, CanvasNode<T>>,
): CanvasNode<T>[] {
  if (pinnedIds.size === 0) return windowedNodes;
  const inWindow = new Set(windowedNodes.map((n) => n.id));
  const merged = windowedNodes.slice();
  if (nodeById) {
    for (const id of pinnedIds) {
      if (inWindow.has(id)) continue;
      const node = nodeById.get(id);
      if (node) {
        merged.push(node);
        inWindow.add(id);
      }
    }
    return merged;
  }
  for (const node of allNodes) {
    if (pinnedIds.has(node.id) && !inWindow.has(node.id)) {
      merged.push(node);
      inWindow.add(node.id);
    }
  }
  return merged;
}
