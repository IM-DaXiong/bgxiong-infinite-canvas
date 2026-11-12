/**
 * K6 Listener Binder 类型定义（K1 冻结，早于 K4/K5/K6）。
 *
 * K4 产出 dragHandlers 袋 → K5 产出 resizeHandlers 袋 →
 * K6 binder 合并 bind。
 *
 * 纯类型 + 文档注释，无 React，无运行时代码。
 */

import type { ContentBounds, MarqueePointerState, MarqueeRect } from '../core/types';
import type { DragLogContext } from '../interaction/canvasDragLog';
import type { CanvasTileResizeMode, InfiniteCanvasProps, CanvasViewportChangeMeta, CanvasHistoryGesture } from '../types';

/** Drag 原生 handler 袋（K4 useCanvasNodeDrag 返回） */
export interface CanvasRootDragHandlers {
  onRootMouseDown: (e: MouseEvent) => void;
  onRootMouseMove: (e: MouseEvent) => void;
  onRootMouseUp: (e: MouseEvent) => void;
  processNodeDragPointerMove: (clientX: number, clientY: number) => void;
  finishNodeDragFromEvent: (ev: MouseEvent) => void;
  abortNodeDragForResize: (reason: string) => void;
}

/** Selection / Marquee handler 袋（K3 useCanvasSelection 返回） */
export interface CanvasRootSelectionHandlers {
  onMarqueeStart: (e: MouseEvent) => void;
  onMarqueeMove: (e: MouseEvent) => void;
  onMarqueeEnd: (e: MouseEvent) => void;
  onBlankClick: () => void;
}

/** Resize handler 袋（K5 useCanvasNodeResize 返回） */
export interface CanvasRootResizeHandlers {
  isResizeBlockingDrag: () => boolean;
  abortNodeDragForResize: (reason: string) => void;
  startResize: (nodeId: string, e: React.PointerEvent, mode?: CanvasTileResizeMode) => void;
}

/**
 * 手势 handler 袋（历史类型；运行时 SSOT = `createCanvasRootWheelTouchHandlers` + binder）。
 * 勿再新增 `useCanvasRootGestures` 双路径。
 */
export interface CanvasRootGestureHandlers {
  onWheel: (e: WheelEvent) => void;
  onTouchStart: (e: TouchEvent) => void;
  onTouchMove: (e: TouchEvent) => void;
  onTouchEnd: (e: TouchEvent) => void;
  onMiddleMouseDown: (e: MouseEvent) => void;
  onMiddleMouseUp: (e: MouseEvent) => void;
}

/** Listener binder 完整 host 描述（K6 bindCanvasRootListeners 参数） */
export interface CanvasRootListenerHost {
  disabled: boolean;
  interactionPolicyRef: React.RefObject<{ allowNodeDrag: boolean; allowMarquee: boolean }>;
  panZoom: {
    panRef: React.RefObject<{ x: number; y: number }>;
    scaleRef: React.RefObject<number>;
    panTo: (x: number, y: number, notify?: 'pan' | 'immediate', meta?: CanvasViewportChangeMeta) => void;
    zoomAt: (anchorX: number, anchorY: number, zoomFactor: number, origin: { x: number; y: number }, meta?: CanvasViewportChangeMeta) => void;
    applyPanDeltaThenZoomAt: (panDx: number, panDy: number, anchorX: number, anchorY: number, zoomFactor: number, origin: { x: number; y: number }) => void;
    flushNotify: () => void;
  };
  drag: CanvasRootDragHandlers;
  selection: CanvasRootSelectionHandlers;
  resize: CanvasRootResizeHandlers;
  gestures: CanvasRootGestureHandlers;
}

export interface CanvasRootListenerRuntime {
  disabled: boolean;
  clickSelectMode: "default" | "toggle-single" | "toggle-multi" | "select-add";
  interactionPolicyRef: React.RefObject<{ allowNodeDrag: boolean; allowMarquee: boolean }>;
  hostRectRef: React.RefObject<DOMRect | null>;
  nodesRef: React.RefObject<Array<{ id: string; x: number; y: number; width: number; height: number }>>;
  contentBoundsRef: React.RefObject<ContentBounds>;
  /** 世界层绘制/裁剪 SSOT；wheel/pinch 锚点缩放须与此 min 角一致 */
  renderContentBoundsRef: React.RefObject<ContentBounds>;
  positionMapRef: React.RefObject<Map<string, { x: number; y: number }>>;
  panRef: React.RefObject<{ x: number; y: number }>;
  scaleRef: React.RefObject<number>;
  panStateRef: React.MutableRefObject<{ startX: number; startY: number; originPanX: number; originPanY: number } | null>;
  marqueeStateRef: React.MutableRefObject<MarqueePointerState | null>;
  marqueeGestureActiveRef: React.MutableRefObject<boolean>;
  lastMarqueeRectRef: React.MutableRefObject<MarqueeRect | null>;
  dragStateRef: React.MutableRefObject<import('../core/types').DragState | null>;
  dragCommitHandledRef: React.MutableRefObject<boolean>;
  dragPositionsRef: React.RefObject<Record<string, { x: number; y: number }>>;
  dragSessionActiveRef: React.RefObject<boolean>;
  postCommitFreezeRef: React.MutableRefObject<import('../core/types').PostCommitFreeze | null>;
  frozenPositionsRef: React.MutableRefObject<Map<string, { x: number; y: number }>>;
  frozenContentBoundsRef: React.MutableRefObject<ContentBounds | null>;
  rafRef: React.MutableRefObject<number | null>;
  pendingDeltaRef: React.MutableRefObject<{ dx: number; dy: number } | null>;
  activeDragLogRef: React.MutableRefObject<DragLogContext | null>;
  boxSelectedNodeIdsRef: React.RefObject<Set<string>>;
  clickIntentRef: React.MutableRefObject<{ nodeId: string; ctrlKey: boolean; metaKey: boolean; wasSelected: boolean } | null>;
  clickTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  onBlankContextMenuRef: React.RefObject<((e: MouseEvent) => void) | undefined>;
  onBlankClickRef: React.RefObject<(() => void) | undefined>;
  onNodeDoubleClickRef: React.RefObject<((nodeId: string) => void) | undefined>;
  onDragStateChangeRef: React.RefObject<((isDragging: boolean, activeNodeId?: string) => void) | undefined>;
  onNodeDragScreenMoveRef: React.RefObject<InfiniteCanvasProps['onNodeDragScreenMove']>;
  exportDragPinNodeIdRef?: React.MutableRefObject<string | null>;
  onHistoryGesture?: (event: CanvasHistoryGesture) => void;
  panTo: (x: number, y: number, notify?: 'pan' | 'immediate', meta?: CanvasViewportChangeMeta) => void;
  zoomAt: (anchorX: number, anchorY: number, zoomFactor: number, origin: { x: number; y: number }, meta?: CanvasViewportChangeMeta) => void;
  flushNotify: () => void;
  applyPanDeltaThenZoomAt: (panDx: number, panDy: number, anchorX: number, anchorY: number, zoomFactor: number, origin: { x: number; y: number }) => void;
  computeContentBounds: (nodes: Array<{ id: string; x: number; y: number; width: number; height: number }>, override: Record<string, { x: number; y: number }> | null) => ContentBounds;
  isResizeBlockingDrag: () => boolean;
  clearPendingClick: (reason?: string) => void;
  clearResizeGesture: () => void;
  finishResizeGestureRef: React.RefObject<(options: { commit: boolean; reason: string }) => void>;
  applyBoxSelection: (updater: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  emitSelectionChange: (nextIds: Set<string>, marqueeOverride?: MarqueeRect | null) => void;
  tryManualNodeDoubleClick: (nodeId: string, target?: EventTarget | null) => boolean;
  dispatchNodeDoubleClick: (nodeId: string, via: 'native' | 'manual') => void;
  commitDrag: (positions: Record<string, { x: number; y: number }>) => void;
  flushDragFrame: () => void;
  logDrag: (event: string, data: Record<string, unknown>) => void;
  setDragSessionActive: React.Dispatch<React.SetStateAction<boolean>>;
  setDraggingId: React.Dispatch<React.SetStateAction<string | null>>;
  setDragPositions: React.Dispatch<React.SetStateAction<Record<string, { x: number; y: number }>>>;
  setMarqueeRectState: React.Dispatch<React.SetStateAction<MarqueeRect | null>>;
  setIsMarqueeActive: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMiddlePanning: React.Dispatch<React.SetStateAction<boolean>>;
  abortNodeDragForResizeRef: React.MutableRefObject<(reason: string) => void>;
  onNodeDragLeaveHostRef: React.RefObject<
    | ((payload: { nodeId: string; hasMoved: boolean; exportNodeIds: string[] }) => void)
    | undefined
  >;
  nodeDragSessionCleanupRef: React.MutableRefObject<(() => void) | null>;
  touchPinchPendingRef: React.MutableRefObject<{ panDx: number; panDy: number; anchorX: number; anchorY: number; zoomFactor: number } | null>;
  touchPinchRafRef: React.MutableRefObject<number | null>;
  touchPinchStateRef: React.MutableRefObject<{ active: boolean; lastDistance: number; lastMidpoint: { x: number; y: number } } | null>;
  lastNodeClickRef: React.MutableRefObject<{ nodeId: string; atMs: number } | null>;
  lastDblDispatchRef: React.MutableRefObject<{ nodeId: string; atMs: number } | null>;
  dragLogSeqRef: React.MutableRefObject<number>;
  onNodeDragPrepareRef: React.RefObject<((activeNodeId: string) => void) | undefined>;
  /** K4+：节点 mousedown 委托 drag hook */
  handleNodeMouseDown?: (e: MouseEvent, nodeEl: HTMLElement, nodeId: string) => void;
  processNodeDragPointerMove?: (clientX: number, clientY: number) => void;
  finishNodeDragFromEvent?: (ev: MouseEvent) => void;
}
