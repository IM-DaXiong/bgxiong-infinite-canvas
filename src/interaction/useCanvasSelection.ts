/**
 * useCanvasSelection — IC 选中管理 hook（K3.1）
 *
 * 职责：
 * - boxSelectedNodeIds 状态管理
 * - selectionClearNonce / initialSelectedIds 同步
 * - emitSelectionChange（去重通知父级）
 * - applyBoxSelection（更新选中集 + mirror）
 * - flushPendingClickSelection（Delete 前提交延迟单击）
 * - clearPendingClick（取消 250ms 定时器）
 *
 * INV-IC-CORE-07: 四种 clickSelectMode + 250ms 单击延迟
 */

import { useRef, useState, useCallback, useEffect } from 'react';
import type { CanvasSelection } from '../types';
import type { MarqueeRect } from '../core/types';
import { log } from '../core/diagnostics';
import { applyClickSelectMode, type ClickSelectMode } from './applyClickSelectMode';

export interface UseCanvasSelectionParams {
  initialSelectedIds?: Set<string> | null;
  selectionClearNonce?: number;
  selectionMirrorRef?: React.MutableRefObject<Set<string>>;
  clickSelectMode: ClickSelectMode;
  onSelectionChange?: (selection: CanvasSelection) => void;
  /** INV-LINK-MARQUEE-01: compose listener writes this; do not keep a second unused ref. */
  lastMarqueeRectRef: React.MutableRefObject<MarqueeRect | null>;
}

export interface UseCanvasSelectionResult {
  boxSelectedNodeIds: Set<string>;
  boxSelectedNodeIdsRef: React.RefObject<Set<string>>;
  applyBoxSelection: (updater: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  emitSelectionChange: (nextIds: Set<string>, marqueeOverride?: MarqueeRect | null) => void;
  flushPendingClickSelection: () => void;
  clearPendingClick: (reason?: string) => void;
  clickTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  clickIntentRef: React.MutableRefObject<{ nodeId: string; ctrlKey: boolean; metaKey: boolean; wasSelected: boolean } | null>;
}

const marqueeRectsEqual = (a: MarqueeRect | null | undefined, b: MarqueeRect | null | undefined) => {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;
};

export function useCanvasSelection(params: UseCanvasSelectionParams): UseCanvasSelectionResult {
  const {
    initialSelectedIds,
    selectionClearNonce = 0,
    selectionMirrorRef,
    clickSelectMode,
    onSelectionChange,
    lastMarqueeRectRef,
  } = params;

  const [boxSelectedNodeIds, setBoxSelectedNodeIds] = useState<Set<string>>(() => {
    return initialSelectedIds ?? new Set();
  });
  const boxSelectedNodeIdsRef = useRef(boxSelectedNodeIds);
  boxSelectedNodeIdsRef.current = boxSelectedNodeIds;

  const prevInitialSelIdsRef = useRef<Set<string> | null>(null);
  const prevSelectionEmitRef = useRef<Set<string>>(new Set());
  const prevMarqueeEmitRef = useRef<MarqueeRect | null>(null);
  const onSelectionChangeRef = useRef(onSelectionChange);
  onSelectionChangeRef.current = onSelectionChange;

  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clickIntentRef = useRef<{ nodeId: string; ctrlKey: boolean; metaKey: boolean; wasSelected: boolean } | null>(null);

  // ===== emitSelectionChange =====
  const emitSelectionChange = useCallback((nextIds: Set<string>, marqueeOverride?: MarqueeRect | null) => {
    const marquee =
      marqueeOverride !== undefined ? marqueeOverride : lastMarqueeRectRef.current ?? null;
    const prev = prevSelectionEmitRef.current;
    const prevMarquee = prevMarqueeEmitRef.current;
    const idsSame = prev.size === nextIds.size && [...nextIds].every((id) => prev.has(id));
    const marqueeSame = marqueeRectsEqual(marquee, prevMarquee);
    if (idsSame && marqueeSame) return;
    prevSelectionEmitRef.current = new Set(nextIds);
    prevMarqueeEmitRef.current = marquee ? { ...marquee } : null;
    log("I2I_CANVAS_SEL", "selection change", {
      nodeIds: Array.from(nextIds).slice(0, 30),
      size: nextIds.size,
      prevSize: prev.size,
      marquee: marquee ? { w: marquee.width, h: marquee.height } : null,
      sync: true,
    });
    onSelectionChangeRef.current?.({ nodeIds: nextIds, marqueeRect: marquee ?? null });
  }, [lastMarqueeRectRef]);

  // ===== applyBoxSelection =====
  const applyBoxSelection = useCallback(
    (updater: Set<string> | ((prev: Set<string>) => Set<string>)) => {
      const prev = boxSelectedNodeIdsRef.current;
      const next = typeof updater === "function" ? updater(prev) : updater;
      boxSelectedNodeIdsRef.current = next;
      if (selectionMirrorRef) {
        selectionMirrorRef.current = new Set(next);
      }
      setBoxSelectedNodeIds(next);
      emitSelectionChange(next);
    },
    [emitSelectionChange, selectionMirrorRef],
  );

  // ===== clearPendingClick =====
  const clearPendingClick = useCallback((reason?: string) => {
    if (clickTimerRef.current !== null) {
      clearTimeout(clickTimerRef.current);
      log("I2I_CANVAS_CLICK", "timer cancelled", { reason: reason ?? "unknown" });
      clickTimerRef.current = null;
    }
  }, []);

  // ===== flushPendingClickSelection =====
  const flushPendingClickSelection = useCallback(() => {
    if (clickTimerRef.current === null) return;
    clearTimeout(clickTimerRef.current);
    clickTimerRef.current = null;
    const intent = clickIntentRef.current;
    clickIntentRef.current = null;
    if (!intent) return;
    // INV-SEG-DEL-SEL-02: delayed click flush must not collapse a live multi-select.
    if (boxSelectedNodeIdsRef.current.size > 1) {
      log("I2I_CANVAS_CLICK", "flush skipped multi-select", {
        size: boxSelectedNodeIdsRef.current.size,
        pendingNodeId: intent.nodeId,
      });
      return;
    }
    const newSel = applyClickSelectMode({
      mode: clickSelectMode,
      intent,
      currentSelected: boxSelectedNodeIdsRef.current,
    });
    log("I2I_CANVAS_CLICK", "flush pending click selection", {
      nodeId: intent.nodeId,
      size: newSel.size,
    });
    applyBoxSelection(newSel);
  }, [applyBoxSelection, clickSelectMode]);

  // ===== initialSelectedIds sync =====
  useEffect(() => {
    // INV-SEG-DEL-SEL-05: only seed identity changes may override live selection.
    if (prevInitialSelIdsRef.current === initialSelectedIds) return;
    prevInitialSelIdsRef.current = initialSelectedIds ?? null;
    if (!initialSelectedIds) return;
    const currentIds = boxSelectedNodeIdsRef.current;
    const needsUpdate =
      currentIds.size !== initialSelectedIds.size ||
      ![...initialSelectedIds].every((id) => currentIds.has(id));
    if (needsUpdate) {
      log("I2I_CANVAS_SEL", "PROP_SYNC override from initialSelectedIds", {
        reason: "prop-sync",
        currentIds: Array.from(currentIds).slice(0, 20),
        newIds: Array.from(initialSelectedIds).slice(0, 20),
        currentSize: currentIds.size,
        newSize: initialSelectedIds.size,
      });
      applyBoxSelection(new Set(initialSelectedIds));
    }
  }, [initialSelectedIds, applyBoxSelection]);

  // ===== selectionClearNonce =====
  useEffect(() => {
    if (selectionClearNonce <= 0) return;
    prevSelectionEmitRef.current = new Set();
    applyBoxSelection(new Set());
  }, [selectionClearNonce, applyBoxSelection]);

  return {
    boxSelectedNodeIds,
    boxSelectedNodeIdsRef,
    applyBoxSelection,
    emitSelectionChange,
    flushPendingClickSelection,
    clearPendingClick,
    clickTimerRef,
    clickIntentRef,
  };
}
