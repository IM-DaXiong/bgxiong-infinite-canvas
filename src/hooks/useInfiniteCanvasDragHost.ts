/**
 * InfiniteCanvas 宿主侧拖动稳定性（SSOT）
 *
 * 对齐 BUG-2026-06-02-006 / INV-MASONRY-DRAG-03：
 * - mousedown：prepare（冻结布局门控 + 备快照 + dragEpoch），**禁止** swap props nodes
 * - 超阈值：onDragStateChange(true) 仅确保 prepare 已执行
 * - commit：dragEpoch 门控，防止 reset 后 stale mouseup 写回
 *
 * 参考：useMasonryCanvasHost · useRoleCanvas
 */
import { useCallback, useRef, useState } from "react";
import type { CanvasNode } from "../types";
import { log } from "../core/diagnostics";

export type InfiniteCanvasDragPositionMap = Record<string, { x: number; y: number }>;

export interface UseInfiniteCanvasDragHostParams<T> {
  liveNodes: CanvasNode<T>[];
  onCommitPositions: (positions: InfiniteCanvasDragPositionMap) => void;
  logTag?: string;
  scopeKey?: string | null;
  /** 与 masonry `freezeLayoutWhileDraggingRef` 等同源时可传入外部 ref（真正拖动超阈值） */
  isDraggingRef?: React.MutableRefObject<boolean>;
  /** mousedown prepare 冻结 finalNodes；与 isDraggingRef 分离，避免纯单击阻塞 RO */
  layoutPrepareFreezeRef?: React.MutableRefObject<boolean>;
  /** mousedown 同步：暂停 layout sync / masonry 等 */
  onPrepareSession?: () => void;
  /** mouseup 释放拖动会话 */
  onReleaseSession?: () => void;
}

export interface UseInfiniteCanvasDragHostResult<T> {
  isDraggingRef: React.MutableRefObject<boolean>;
  isDragging: boolean;
  displayedNodesRef: React.MutableRefObject<CanvasNode<T>[]>;
  nodesForInfiniteCanvas: CanvasNode<T>[];
  onNodeDragPrepare: () => void;
  onDragStateChange: (isDragging: boolean) => void;
  onAllNodePositionsCommit: (positions: InfiniteCanvasDragPositionMap) => void;
  /** dragEpoch 门控 commit；stale 或 reset 后返回 false */
  tryCommitPositions: (positions: InfiniteCanvasDragPositionMap) => boolean;
  bumpResetEpoch: () => void;
}

export function useInfiniteCanvasDragHost<T>(
  params: UseInfiniteCanvasDragHostParams<T>,
): UseInfiniteCanvasDragHostResult<T> {
  const {
    liveNodes,
    onCommitPositions,
    logTag = "CANVAS_DRAG_HOST",
    scopeKey = null,
    isDraggingRef: externalIsDraggingRef,
    layoutPrepareFreezeRef: externalLayoutPrepareFreezeRef,
    onPrepareSession,
    onReleaseSession,
  } = params;

  const internalIsDraggingRef = useRef(false);
  const internalLayoutPrepareFreezeRef = useRef(false);
  const isDraggingRef = externalIsDraggingRef ?? internalIsDraggingRef;
  const layoutPrepareFreezeRef = externalLayoutPrepareFreezeRef ?? internalLayoutPrepareFreezeRef;
  const [isDragging, setIsDragging] = useState(false);
  const dragEpochRef = useRef<number | null>(null);
  const resetEpochRef = useRef(0);
  const dragSnapshotRef = useRef<CanvasNode<T>[]>([]);
  const displayedNodesRef = useRef(liveNodes);
  displayedNodesRef.current = liveNodes;

  const prepareNodeDrag = useCallback(() => {
    layoutPrepareFreezeRef.current = true;
    // isDraggingRef 仅超阈值 onDragStateChange(true) 置位；prepare 只冻结 finalNodes，不阻塞 RO。
    dragSnapshotRef.current = displayedNodesRef.current.map((n) => ({
      ...n,
      data: n.data,
    }));
    dragEpochRef.current = resetEpochRef.current;
    onPrepareSession?.();
    log(logTag, "drag_prepare", {
      scopeKey,
      nodeCount: dragSnapshotRef.current.length,
      samplePos: dragSnapshotRef.current.slice(0, 2).map((n) => ({ id: n.id, x: n.x, y: n.y })),
    });
  }, [logTag, onPrepareSession, scopeKey, layoutPrepareFreezeRef]);

  const onDragStateChange = useCallback(
    (active: boolean) => {
      if (active) {
        if (!layoutPrepareFreezeRef.current) prepareNodeDrag();
        isDraggingRef.current = true;
        setIsDragging(true);
        log(logTag, "drag_active", { scopeKey });
        return;
      }
      onReleaseSession?.();
      layoutPrepareFreezeRef.current = false;
      isDraggingRef.current = false;
      dragSnapshotRef.current = [];
      setIsDragging(false);
      dragEpochRef.current = null;
      log(logTag, "drag_release", { scopeKey });
    },
    [logTag, onReleaseSession, prepareNodeDrag, scopeKey, layoutPrepareFreezeRef, isDraggingRef],
  );

  const tryCommitPositions = useCallback(
    (positions: InfiniteCanvasDragPositionMap): boolean => {
      const dragEpoch = dragEpochRef.current;
      const resetEpoch = resetEpochRef.current;
      if (dragEpoch == null || dragEpoch !== resetEpoch) {
        log(logTag, "drag_commit_ignored_stale", {
          scopeKey,
          resetEpoch,
          dragEpoch,
          count: Object.keys(positions).length,
        });
        return false;
      }
      onCommitPositions(positions);
      return true;
    },
    [logTag, onCommitPositions, scopeKey],
  );

  const onAllNodePositionsCommit = tryCommitPositions;

  const bumpResetEpoch = useCallback(() => {
    resetEpochRef.current += 1;
    dragEpochRef.current = null;
    isDraggingRef.current = false;
    layoutPrepareFreezeRef.current = false;
    dragSnapshotRef.current = [];
    setIsDragging(false);
    onReleaseSession?.();
  }, [onReleaseSession]);

  // 始终传 liveNodes（由 useMasonryCanvasLayout frozenFinalNodesRef 冻结）；禁止 swap 快照
  const nodesForInfiniteCanvas = liveNodes;

  return {
    isDraggingRef,
    isDragging,
    displayedNodesRef,
    nodesForInfiniteCanvas,
    onNodeDragPrepare: prepareNodeDrag,
    onDragStateChange,
    onAllNodePositionsCommit,
    tryCommitPositions,
    bumpResetEpoch,
  };
}
