/**
 * INV-CANVAS-TILE-RESET-04/05/08 · gated size overlay + single commit; reduced-motion instant.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CanvasNode, NodeResizeCommit } from "../types";
import {
  CANVAS_TILE_RESET_SIZE_LOG,
  CANVAS_TILE_RESET_SIZE_POP,
} from "./tileResetEvents";
import { log } from "../core/diagnostics";

const SIZE_ANIM_MS = 240;
const EPSILON_PX = 1;
const REQUEST_DEDUP_MS = 80;

export type UseCanvasTileResetSizeParams<T> = {
  nodes: CanvasNode<T>[];
  resolveTileResetSize?: (nodeId: string) => { width: number; height: number } | null;
  onNodeResizeCommit?: (commit: NodeResizeCommit) => void;
  isResizeBlockingDrag: () => boolean;
};

export type UseCanvasTileResetSizeResult = {
  resetSizeNodeId: string | null;
  resetSizeDimensions: { width: number; height: number } | null;
  requestTileResetSize: (nodeId: string) => void;
  cancelTileResetSize: (reason: string) => void;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function escapeSelectorAttr(id: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(id);
  return id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function dispatchPop(nodeId: string) {
  if (typeof document === "undefined") return;
  const safe = escapeSelectorAttr(nodeId);
  const hit = document.querySelector(`[data-canvas-reset-size][data-reset-node-id="${safe}"]`);
  const nodeEl =
    hit?.closest("[data-canvas-node]")
    ?? document.querySelector(`[data-canvas-node][data-node-id="${safe}"]`);
  const root = nodeEl?.querySelector("[data-canvas-size-pop-root]") ?? nodeEl;
  root?.dispatchEvent(new CustomEvent(CANVAS_TILE_RESET_SIZE_POP, { bubbles: false }));
}

export function useCanvasTileResetSize<T>(
  params: UseCanvasTileResetSizeParams<T>,
): UseCanvasTileResetSizeResult {
  const { nodes, resolveTileResetSize, onNodeResizeCommit, isResizeBlockingDrag } = params;

  const [resetSizeNodeId, setResetSizeNodeId] = useState<string | null>(null);
  const [resetSizeDimensions, setResetSizeDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const resolveRef = useRef(resolveTileResetSize);
  resolveRef.current = resolveTileResetSize;
  const commitRef = useRef(onNodeResizeCommit);
  commitRef.current = onNodeResizeCommit;
  const targetRef = useRef<{ nodeId: string; width: number; height: number } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRequestRef = useRef<{ nodeId: string; atMs: number } | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelTileResetSize = useCallback(
    (reason: string) => {
      if (targetRef.current) {
        log(CANVAS_TILE_RESET_SIZE_LOG, "reset_cancel", {
          nodeId: targetRef.current.nodeId,
          reason,
        });
      }
      targetRef.current = null;
      clearTimer();
      setResetSizeNodeId(null);
      setResetSizeDimensions(null);
    },
    [clearTimer],
  );

  const finishCommit = useCallback(
    (nodeId: string, width: number, height: number, motion: "anim" | "reduce" | "instant") => {
      log(CANVAS_TILE_RESET_SIZE_LOG, "reset_commit", { nodeId, width, height, motion });
      try {
        commitRef.current?.({ id: nodeId, width, height });
      } catch (err) {
        log(CANVAS_TILE_RESET_SIZE_LOG, "reset_commit_failed", {
          nodeId,
          err: String(err),
        });
      }
      targetRef.current = null;
      clearTimer();
      setResetSizeNodeId(null);
      setResetSizeDimensions(null);
    },
    [clearTimer],
  );

  const requestTileResetSize = useCallback(
    (nodeId: string) => {
      const now = Date.now();
      const last = lastRequestRef.current;
      if (last && last.nodeId === nodeId && now - last.atMs < REQUEST_DEDUP_MS) return;
      lastRequestRef.current = { nodeId, atMs: now };

      if (isResizeBlockingDrag()) {
        log(CANVAS_TILE_RESET_SIZE_LOG, "reset_skip_resize", { nodeId });
        return;
      }

      const resolve = resolveRef.current;
      if (!resolve) {
        log(CANVAS_TILE_RESET_SIZE_LOG, "reset_skip_unsupported", { nodeId, reason: "no_resolver" });
        return;
      }
      const target = resolve(nodeId);
      if (!target) {
        log(CANVAS_TILE_RESET_SIZE_LOG, "reset_skip_unsupported", { nodeId });
        return;
      }

      const node = nodesRef.current.find((n) => n.id === nodeId);
      if (!node) return;

      const dw = Math.abs(node.width - target.width);
      const dh = Math.abs(node.height - target.height);
      if (dw < EPSILON_PX && dh < EPSILON_PX) {
        if (!prefersReducedMotion()) dispatchPop(nodeId);
        log(CANVAS_TILE_RESET_SIZE_LOG, "reset_pop", { nodeId });
        return;
      }

      // Restart toward same target if already animating
      clearTimer();
      targetRef.current = { nodeId, width: target.width, height: target.height };

      log(CANVAS_TILE_RESET_SIZE_LOG, "reset_start", {
        nodeId,
        from: { w: node.width, h: node.height },
        to: target,
      });

      if (prefersReducedMotion()) {
        finishCommit(nodeId, target.width, target.height, "reduce");
        return;
      }

      setResetSizeNodeId(nodeId);
      setResetSizeDimensions({ width: node.width, height: node.height });
      requestAnimationFrame(() => {
        if (!targetRef.current || targetRef.current.nodeId !== nodeId) return;
        setResetSizeDimensions({ width: target.width, height: target.height });
      });

      timerRef.current = setTimeout(() => {
        const t = targetRef.current;
        if (!t || t.nodeId !== nodeId) return;
        finishCommit(t.nodeId, t.width, t.height, "anim");
      }, SIZE_ANIM_MS + 40);
    },
    [clearTimer, finishCommit, isResizeBlockingDrag],
  );

  useEffect(() => () => clearTimer(), [clearTimer]);

  return {
    resetSizeNodeId,
    resetSizeDimensions,
    requestTileResetSize,
    cancelTileResetSize,
  };
}
