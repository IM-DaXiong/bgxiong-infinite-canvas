/**
 * applyDragPositionsToNodes — 拖动/freeze 期间 nodes 结构共享（K2 性能）
 *
 * 仅对坐标变化的 id 分配新对象；其余保留原元素引用。
 */

import type { CanvasNode } from '../types';

export interface ApplyDragPositionsOptions {
  dragPositions: Record<string, { x: number; y: number }>;
  frozenPositions: Map<string, { x: number; y: number }>;
  freezePositions: Record<string, { x: number; y: number }> | null | undefined;
  /** dragStateRef.current !== null */
  isDragSessionLive: boolean;
}

export function applyDragPositionsToNodes<T>(
  nodes: CanvasNode<T>[],
  opts: ApplyDragPositionsOptions,
): CanvasNode<T>[] {
  const { dragPositions, frozenPositions, freezePositions, isDragSessionLive } = opts;
  const hasFreeze = freezePositions != null && Object.keys(freezePositions).length > 0;
  const hasDragPos = Object.keys(dragPositions).length > 0;

  if (!isDragSessionLive && !hasFreeze) {
    return nodes;
  }

  let changed = false;
  const out: CanvasNode<T>[] = new Array(nodes.length);

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const fp = freezePositions?.[n.id];
    if (fp) {
      if (n.x === fp.x && n.y === fp.y) {
        out[i] = n;
      } else {
        out[i] = { ...n, x: fp.x, y: fp.y };
        changed = true;
      }
      continue;
    }
    const dp = dragPositions[n.id];
    if (dp) {
      if (n.x === dp.x && n.y === dp.y) {
        out[i] = n;
      } else {
        out[i] = { ...n, x: dp.x, y: dp.y };
        changed = true;
      }
      continue;
    }
    if (isDragSessionLive) {
      const f = frozenPositions.get(n.id);
      if (f) {
        if (n.x === f.x && n.y === f.y) {
          out[i] = n;
        } else {
          out[i] = { ...n, x: f.x, y: f.y };
          changed = true;
        }
        continue;
      }
    }
    out[i] = n;
  }

  if (!changed && !hasDragPos && !hasFreeze) {
    return nodes;
  }
  return out;
}
