/**
 * INV-IC-MOUNT-GROW：id 集变化时如何改写 mountedIds（禁止增长路径清空）。
 */

import { isCanvasNodeIdSetGrowOnly, isCanvasNodeIdSetShrinkOnly } from "../core/nodeIdSetChange";

export type CanvasMountedIdsReconcileKind =
  | "shrink_prune"
  | "first_fill_seed"
  | "grow_keep"
  | "intersect_prune";

export function reconcileCanvasMountedIds(args: {
  prevIdSet: ReadonlySet<string>;
  nextIdSet: ReadonlySet<string>;
  prevMounted: ReadonlySet<string>;
}): { mounted: Set<string>; kind: CanvasMountedIdsReconcileKind } {
  const { prevIdSet, nextIdSet, prevMounted } = args;

  if (isCanvasNodeIdSetShrinkOnly(prevIdSet, nextIdSet)) {
    const mounted = new Set<string>();
    for (const id of prevMounted) {
      if (nextIdSet.has(id)) mounted.add(id);
    }
    return { mounted, kind: "shrink_prune" };
  }

  if (prevIdSet.size === 0 && nextIdSet.size > 0) {
    return { mounted: new Set(nextIdSet), kind: "first_fill_seed" };
  }

  if (isCanvasNodeIdSetGrowOnly(prevIdSet, nextIdSet)) {
    return { mounted: new Set(prevMounted), kind: "grow_keep" };
  }

  const mounted = new Set<string>();
  for (const id of prevMounted) {
    if (nextIdSet.has(id)) mounted.add(id);
  }
  return { mounted, kind: "intersect_prune" };
}
