export function isCanvasNodeIdSetShrinkOnly(prevIds: ReadonlySet<string>, nextIds: ReadonlySet<string>): boolean {
  if (nextIds.size >= prevIds.size || prevIds.size === 0) return false;
  for (const id of nextIds) {
    if (!prevIds.has(id)) return false;
  }
  return true;
}

/** 节点 id 集合仅增长（prev ⊆ next 且 next 更大；INV-IC-MOUNT-GROW-01） */
export function isCanvasNodeIdSetGrowOnly(prevIds: ReadonlySet<string>, nextIds: ReadonlySet<string>): boolean {
  if (nextIds.size <= prevIds.size || prevIds.size === 0) return false;
  for (const id of prevIds) {
    if (!nextIds.has(id)) return false;
  }
  return true;
}
