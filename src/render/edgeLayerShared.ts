/** 默认 promotedEdgeIds：避免 InfiniteCanvas 每帧 new Set() 导致 over 层抖动 */
export const EMPTY_PROMOTED_EDGE_IDS: ReadonlySet<string> = new Set<string>();
export const EMPTY_SUBMIT_BADGE_EDGE_IDS: ReadonlySet<string> = new Set<string>();
