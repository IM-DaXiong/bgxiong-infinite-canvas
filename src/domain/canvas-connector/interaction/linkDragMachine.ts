/**
 * 连线拖拽状态机（§3.1 linkDragMachine · 自 graph-core 迁入并扩展）
 *
 * 职责：拖线手势状态管理（detach / reconnect / cancel arm）。
 * 上游：无。
 * 下游：useCanvasLinkGesture。
 *
 * T5 完成后删除 graph-core/connector/edgeDragMachine.ts。
 */

/** 拖线状态 */
export type LinkDragState = {
  /** 来源节点 id */
  fromNodeId: string;
  /** 指针世界坐标 */
  pointerWorld: { x: number; y: number };
  /** detach 重连时被断开的边 id */
  detachedEdgeId?: string;
  /** detach 重连时被断开的目标节点 id */
  detachedToNodeId?: string;
  /** detach 重连时被断开的目标端口索引 */
  detachedToPortIndex?: number;
  /** 是否已 arm detach cancel（超过阈值后可取消） */
  detachCancelArmed?: boolean;
};

/** 开始拖线 */
export function startLinkDrag(
  fromNodeId: string,
  pointerWorld: { x: number; y: number },
): LinkDragState {
  return { fromNodeId, pointerWorld };
}

/** 更新拖线指针位置 */
export function moveLinkDrag(
  state: LinkDragState,
  pointerWorld: { x: number; y: number },
): LinkDragState {
  return { ...state, pointerWorld };
}

/** detach 重连：断开已有边，进入重连模式 */
export function detachEdgeForReconnect(
  state: LinkDragState,
  detached: { edgeId: string; toNodeId: string; toPortIndex: number },
): LinkDragState {
  return {
    ...state,
    detachedEdgeId: detached.edgeId,
    detachedToNodeId: detached.toNodeId,
    detachedToPortIndex: detached.toPortIndex,
  };
}

/** arm detach cancel：超过阈值后允许取消重连 */
export function armDetachCancel(state: LinkDragState): LinkDragState {
  return { ...state, detachCancelArmed: true };
}

/** 取消 detach 重连，恢复到原始边 */
export function cancelDetach(state: LinkDragState): LinkDragState {
  return {
    ...state,
    detachedEdgeId: undefined,
    detachedToNodeId: undefined,
    detachedToPortIndex: undefined,
    detachCancelArmed: false,
  };
}
