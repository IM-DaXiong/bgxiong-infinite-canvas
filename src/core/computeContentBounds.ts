/**
 * 计算节点集合的内容包围盒（含 padding）。
 *
 * SSOT：此函数是 contentBounds 的纯函数实现；InfiniteCanvas.tsx 内联版本
 * 将在 K1 中替换为 import 此模块。
 *
 * INV-IC-CORE-03 / INV-IC-CORE-05 相关：postCommitFreeze 使用同一算法。
 */

import { CONTENT_BOUNDS_PADDING } from '../constants';

export interface ContentBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** 空节点集的默认包围盒 */
const EMPTY_BOUNDS: ContentBounds = { minX: 0, minY: 0, maxX: 400, maxY: 300 };

/**
 * 计算节点集合的内容包围盒。
 *
 * @param baseNodes 节点列表（须含 id/x/y/width/height）
 * @param overridePositions 覆盖坐标（拖拽中 / freeze 时）
 * @param padding 留白（默认 CONTENT_BOUNDS_PADDING = 96）
 * @returns 包围盒（世界坐标）
 */
export function computeContentBounds(
  baseNodes: Array<{ id: string; x: number; y: number; width: number; height: number }>,
  overridePositions: Record<string, { x: number; y: number }> | null,
  padding: number = CONTENT_BOUNDS_PADDING,
): ContentBounds {
  if (baseNodes.length === 0) return EMPTY_BOUNDS;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of baseNodes) {
    const op = overridePositions?.[n.id];
    const x = op ? op.x : n.x;
    const y = op ? op.y : n.y;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + n.width);
    maxY = Math.max(maxY, y + n.height);
  }
  return {
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
  };
}
