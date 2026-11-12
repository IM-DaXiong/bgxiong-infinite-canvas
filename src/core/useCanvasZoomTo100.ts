/**
 * Mode B zoom-to-100% for InfiniteCanvas (INV-CANVAS-ZOOM-100-01).
 * Extracted from compose so K-SIZE-02 stays under 600 lines.
 */
import { useCallback, type RefObject } from "react";
import type { CanvasViewport, CanvasViewportChangeMeta } from "../types";
import { startCanvasZoomToScaleAnimation } from "../utils/canvasViewportAnimate";
import type { CanvasViewportStore } from "./canvasViewportStore";
import type { ContentBounds } from "./types";

export function useCanvasZoomTo100(args: {
  rootRef: RefObject<HTMLDivElement | null>;
  renderContentBoundsRef: RefObject<ContentBounds>;
  viewportStore: CanvasViewportStore;
  minScale: number;
  maxScale: number;
}): {
  applyViewportImperative: (
    vp: CanvasViewport,
    meta?: CanvasViewportChangeMeta,
  ) => void;
  zoomTo100: () => void;
} {
  const { rootRef, renderContentBoundsRef, viewportStore, minScale, maxScale } =
    args;

  const applyViewportImperative = useCallback(
    (
      vp: CanvasViewport,
      meta: CanvasViewportChangeMeta = { source: "system", kind: "command" },
    ) => {
      viewportStore.mutate(vp, "immediate", meta);
    },
    [viewportStore],
  );

  const zoomTo100 = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const origin = renderContentBoundsRef.current;
    startCanvasZoomToScaleAnimation({
      getViewport: () => viewportStore.getSnapshot(),
      applyViewport: (viewport, phase) =>
        applyViewportImperative(viewport, {
          source: "user",
          kind: "command",
          phase: phase === "frame" ? "preview" : "commit",
        }),
      hostWidth: el.clientWidth,
      hostHeight: el.clientHeight,
      targetScale: 1,
      minScale,
      maxScale,
      worldOrigin: { x: origin.minX, y: origin.minY },
    });
  }, [
    applyViewportImperative,
    maxScale,
    minScale,
    renderContentBoundsRef,
    rootRef,
    viewportStore,
  ]);

  return { applyViewportImperative, zoomTo100 };
}
