import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import type { CanvasNode, CanvasViewport, CanvasViewportChangeMeta } from "../types";
import { viewportToCenterWorldPoint, viewportToFitNodes } from "../utils/canvasMath";
import {
  animateViewportTo,
  animateViewportZoomToScale,
  cancelActiveViewportZoomAnimation,
  discardViewportAnimation,
  type ViewportZoomAnimatePhase,
} from "../utils/canvasViewportAnimate";
import type { CanvasViewportStore } from "./canvasViewportStore";
import type { ContentBounds } from "./types";

type CanvasClientPoint = { clientX: number; clientY: number };

function explicitClientPoint(point: CanvasClientPoint | undefined): CanvasClientPoint | null {
  if (!point || typeof point !== "object") return null;
  // A percent-button click is a UI event at the top-right. It is not a canvas anchor.
  if ("nativeEvent" in point || "currentTarget" in point || "preventDefault" in point) return null;
  if (!Number.isFinite(point.clientX) || !Number.isFinite(point.clientY)) return null;
  return point;
}

function readPointOnRenderedWorld(host: HTMLElement, layer: HTMLElement, point: CanvasClientPoint) {
  const { clientX, clientY } = point;
  const hostRect = host.getBoundingClientRect();
  if (clientX < hostRect.left || clientX >= hostRect.right || clientY < hostRect.top || clientY >= hostRect.bottom) return null;

  // Read the same transform the user is pointing at, including host movement and CSS scaling.
  const worldRect = layer.getBoundingClientRect();
  if (worldRect.width <= 0 || worldRect.height <= 0) return null;
  const style = getComputedStyle(layer);
  const layoutWidth = Number.parseFloat(style.width);
  const layoutHeight = Number.parseFloat(style.height);
  if (!(layoutWidth > 0 && layoutHeight > 0)) return null;
  return {
    x: Number.parseFloat(layer.style.left) + (clientX - worldRect.left) * layoutWidth / worldRect.width,
    y: Number.parseFloat(layer.style.top) + (clientY - worldRect.top) * layoutHeight / worldRect.height,
  };
}

export function useCanvasViewportCommands(args: {
  rootRef: RefObject<HTMLDivElement | null>;
  worldLayerRef: RefObject<HTMLDivElement | null>;
  renderContentBoundsRef: RefObject<ContentBounds>;
  viewportStore: CanvasViewportStore;
  nodes: CanvasNode[];
  scopeKey?: string | null;
  minScale: number;
  maxScale: number;
}) {
  const { rootRef, worldLayerRef, renderContentBoundsRef, viewportStore, scopeKey, minScale, maxScale } = args;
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

  const zoomTo100 = useCallback((point?: CanvasClientPoint) => {
    const { minX, minY } = renderContentBoundsRef.current;
    const worldOrigin = { x: minX, y: minY };
    const animation = {
      getHostSize,
      getViewport: viewportStore.getSnapshot,
      applyViewport: applyAnimatedViewport,
    };
    const hostElement = rootRef.current;
    const host = getHostSize();
    if (!hostElement || !host || host.width <= 0 || host.height <= 0) return;
    const layer = worldLayerRef.current;
    const explicit = explicitClientPoint(point);
    const world = explicit && layer && readPointOnRenderedWorld(hostElement, layer, explicit);
    const targetScale = Math.min(maxScale, Math.max(minScale, 1));
    if (world) {
      animateViewportTo(animation, viewportToCenterWorldPoint(host.width, host.height, world.x, world.y, targetScale, worldOrigin));
      return;
    }
    const nodes = nodesRef.current;
    if (nodes.length > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const node of nodes) {
        minX = Math.min(minX, node.x);
        minY = Math.min(minY, node.y);
        maxX = Math.max(maxX, node.x + node.width);
        maxY = Math.max(maxY, node.y + node.height);
      }
      animateViewportTo(animation, viewportToCenterWorldPoint(
        host.width,
        host.height,
        (minX + maxX) / 2,
        (minY + maxY) / 2,
        targetScale,
        worldOrigin,
      ));
      return;
    }
    animateViewportZoomToScale({
      ...animation,
      targetScale: 1,
      minScale,
      maxScale,
      worldOrigin,
    });
  }, [applyAnimatedViewport, getHostSize, maxScale, minScale, renderContentBoundsRef, rootRef, viewportStore, worldLayerRef]);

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
