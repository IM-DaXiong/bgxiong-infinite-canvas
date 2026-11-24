import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import type { CanvasNode, CanvasViewport, CanvasViewportChangeMeta } from "../types";
import { viewportToCenterWorldPoint, viewportToFitNodes, worldToScreen } from "../utils/canvasMath";
import {
  animateViewportTo,
  animateViewportZoomToScale,
  cancelActiveViewportZoomAnimation,
  discardViewportAnimation,
  type ViewportZoomAnimatePhase,
} from "../utils/canvasViewportAnimate";
import type { CanvasViewportStore } from "./canvasViewportStore";
import type { ContentBounds } from "./types";

export function useCanvasViewportCommands(args: {
  rootRef: RefObject<HTMLDivElement | null>;
  renderContentBoundsRef: RefObject<ContentBounds>;
  viewportStore: CanvasViewportStore;
  nodes: CanvasNode[];
  scopeKey?: string | null;
  minScale: number;
  maxScale: number;
}) {
  const { rootRef, renderContentBoundsRef, viewportStore, scopeKey, minScale, maxScale } = args;
  const nodesRef = useRef(args.nodes);
  nodesRef.current = args.nodes;

  const applyViewportImperative = useCallback(
    (
      vp: CanvasViewport,
      meta: CanvasViewportChangeMeta = { source: "system", kind: "command" },
    ) => {
      cancelActiveViewportZoomAnimation("apply_viewport");
      viewportStore.mutate(vp, "immediate", meta);
    },
    [viewportStore],
  );

  const getHostSize = useCallback(() => {
    const el = rootRef.current;
    return el && { width: el.clientWidth, height: el.clientHeight };
  }, [rootRef]);

  const applyAnimatedViewport = useCallback((viewport: CanvasViewport, phase: ViewportZoomAnimatePhase) => {
    viewportStore.mutate(viewport, "immediate", {
      source: "user",
      kind: "command",
      phase: phase === "frame" ? "preview" : "commit",
    });
  }, [viewportStore]);

  useLayoutEffect(() => () => discardViewportAnimation(applyAnimatedViewport), [applyAnimatedViewport, scopeKey]);

  const zoomTo100 = useCallback((point?: { x: number; y: number }) => {
    const { minX, minY } = renderContentBoundsRef.current;
    const worldOrigin = { x: minX, y: minY };
    const animation = {
      getHostSize,
      getViewport: viewportStore.getSnapshot,
      applyViewport: applyAnimatedViewport,
    };
    const host = getHostSize();
    if (!host || host.width <= 0 || host.height <= 0) return;
    if (point && point.x >= 0 && point.x < host.width && point.y >= 0 && point.y < host.height) {
      const start = viewportStore.getSnapshot();
      const screenOrigin = worldToScreen(0, 0, start, worldOrigin);
      const worldX = (point.x - screenOrigin.x) / start.scale;
      const worldY = (point.y - screenOrigin.y) / start.scale;
      const targetScale = Math.min(maxScale, Math.max(minScale, 1));
      animateViewportTo(animation, viewportToCenterWorldPoint(host.width, host.height, worldX, worldY, targetScale, worldOrigin));
      return;
    }
    animateViewportZoomToScale({
      ...animation,
      targetScale: 1,
      minScale,
      maxScale,
      worldOrigin,
    });
  }, [applyAnimatedViewport, getHostSize, maxScale, minScale, renderContentBoundsRef, viewportStore]);

  const fitAllNodes = useCallback(() => {
    const host = getHostSize();
    const nodes = nodesRef.current;
    if (!host || host.width <= 0 || host.height <= 0 || nodes.length === 0) return;
    const { minX, minY } = renderContentBoundsRef.current;
    const { viewport } = viewportToFitNodes(nodes, host.width, host.height, {
      // The manual zoom floor must not clip distant nodes in this overview.
      minScale: 0,
      maxScale,
      padding: Math.min(48, host.width / 4, host.height / 4),
      worldOrigin: { x: minX, y: minY },
    });
    animateViewportTo({ getHostSize, getViewport: viewportStore.getSnapshot, applyViewport: applyAnimatedViewport }, viewport);
  }, [applyAnimatedViewport, getHostSize, maxScale, renderContentBoundsRef, viewportStore]);

  return { applyViewportImperative, zoomTo100, fitAllNodes };
}
