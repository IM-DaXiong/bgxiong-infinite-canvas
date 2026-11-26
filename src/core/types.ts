/**
 * IC 内核内部类型定义（不对外导出）。
 *
 * K2/K4/K5 共用的空间模型 / freeze / 框选类型。
 */

/** 内容包围盒（世界坐标） */
export interface ContentBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** 框选矩形（屏幕坐标） */
export interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 框选指针会话（mousedown 起点；Ctrl+节点起框时带 originNodeId） */
export interface MarqueePointerState {
  startX: number;
  startY: number;
  /** Ctrl/Cmd+节点零尺寸 mouseup 时走 applyClickSelectMode */
  originNodeId?: string;
}

/**
 * postCommitFreeze 状态。
 * INV-IC-CORE-03：commit 后冻结 positions + contentBounds，
 * 直至 parent nodes 同步或 32ms stale 释放。
 */
export interface PostCommitFreeze {
  positions: Record<string, { x: number; y: number }>;
  contentBounds: ContentBounds;
  armedAtMs: number;
}

/** 拖拽状态（mousedown → mouseup 生命周期） */
export interface DragState {
  mediaBodyPress?: boolean;
  lastPointer?: { x: number; y: number };
  /** Screen-space drag origin, translated with the viewport during wheel pan. */
  startX: number;
  startY: number;
  originPos: { x: number; y: number };
  originMultiPositions: Record<string, { x: number; y: number }>;
  nodeId: string;
  isMulti: boolean;
  hasMoved: boolean;
  onClickIfNoDrag: (() => void) | null;
}
