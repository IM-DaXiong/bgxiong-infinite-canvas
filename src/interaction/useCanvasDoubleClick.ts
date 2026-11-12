/**
 * useCanvasDoubleClick — IC 双击检测 hook（K3.3）
 *
 * 职责：
 * - 手动双击检测（拖拽 mousedown 会话会吞掉部分原生 dblclick）
 * - 去重：原生 dblclick 与手动双击可能同帧各触发一次
 *
 * INV-IC-CORE-08: 450ms 手动双击 + 80ms dispatch 去重
 */

import { useRef, useCallback } from 'react';
import { log } from '../core/diagnostics';
import { CANVAS_TILE_RESET_SIZE_DBLCLICK } from './tileResetEvents';

/** 手动双击检测窗口（ms） */
export const NODE_DBLCLICK_WINDOW_MS = 450;

/** dispatch 去重窗口（ms） */
export const DBLCLICK_DISPATCH_DEDUP_MS = 80;

export interface UseCanvasDoubleClickParams {
  onNodeDoubleClick?: (nodeId: string) => void;
  clearPendingClick: (reason: string) => void;
  clickIntentRef: React.MutableRefObject<{ nodeId: string } | null>;
}

export interface UseCanvasDoubleClickResult {
  /** 尝试手动双击检测；返回 true 表示已识别为双击。target 用于标题区改名分流 */
  tryManualNodeDoubleClick: (nodeId: string, target?: EventTarget | null) => boolean;
  /** 原生 dblclick 处理器 */
  dispatchNodeDoubleClick: (nodeId: string, via: 'native' | 'manual') => void;
  lastNodeClickRef: React.MutableRefObject<{ nodeId: string; atMs: number } | null>;
  lastDblDispatchRef: React.MutableRefObject<{ nodeId: string; atMs: number } | null>;
}

export function useCanvasDoubleClick(params: UseCanvasDoubleClickParams): UseCanvasDoubleClickResult {
  const { onNodeDoubleClick, clearPendingClick, clickIntentRef } = params;

  const lastNodeClickRef = useRef<{ nodeId: string; atMs: number } | null>(null);
  const lastDblDispatchRef = useRef<{ nodeId: string; atMs: number } | null>(null);
  const onNodeDoubleClickRef = useRef(onNodeDoubleClick);
  onNodeDoubleClickRef.current = onNodeDoubleClick;

  const dispatchNodeDoubleClick = useCallback((nodeId: string, via: 'native' | 'manual') => {
    const now = Date.now();
    const last = lastDblDispatchRef.current;
    if (last && last.nodeId === nodeId && now - last.atMs < DBLCLICK_DISPATCH_DEDUP_MS) return;
    lastDblDispatchRef.current = { nodeId, atMs: now };
    log("InfiniteCanvas", "node_double_click", { nodeId, via });
    onNodeDoubleClickRef.current?.(nodeId);
  }, []);

  const tryManualNodeDoubleClick = useCallback((nodeId: string, target?: EventTarget | null): boolean => {
    const now = Date.now();
    const prevClick = lastNodeClickRef.current;
    if (prevClick && prevClick.nodeId === nodeId && now - prevClick.atMs <= NODE_DBLCLICK_WINDOW_MS) {
      lastNodeClickRef.current = null;
      clearPendingClick("manual-dblclick");
      clickIntentRef.current = null;
      const el = target instanceof Element ? target : null;
      const resetEl = el?.closest("[data-canvas-reset-size]") as HTMLElement | null;
      if (resetEl) {
        // INV-CANVAS-TILE-RESET-01：热区手动双击 → CustomEvent，不开灯箱/工作台
        resetEl.dispatchEvent(
          new CustomEvent(CANVAS_TILE_RESET_SIZE_DBLCLICK, { bubbles: false }),
        );
        return true;
      }
      const titleEl = el?.closest("[data-canvas-editable-title]") as HTMLElement | null;
      if (titleEl) {
        // C-TITLE-02：标题手动双击 → 改名，不开工作台
        titleEl.dispatchEvent(
          new CustomEvent("canvas-editable-title-manual-dblclick", { bubbles: false }),
        );
        return true;
      }
      dispatchNodeDoubleClick(nodeId, "manual");
      return true;
    }
    lastNodeClickRef.current = { nodeId, atMs: now };
    return false;
  }, [clearPendingClick, clickIntentRef, dispatchNodeDoubleClick]);

  return {
    tryManualNodeDoubleClick,
    dispatchNodeDoubleClick,
    lastNodeClickRef,
    lastDblDispatchRef,
  };
}
