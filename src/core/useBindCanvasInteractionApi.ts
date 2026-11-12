/**
 * Bind InfiniteCanvas imperative API onto host ref (selection / viewport / tile reset).
 */
import { useEffect, type MutableRefObject } from "react";
import type { CanvasInteractionApi, CanvasViewport, WorldPosition, CanvasViewportChangeMeta } from "../types";

export function useBindCanvasInteractionApi(opts: {
  canvasInteractionRef?: MutableRefObject<CanvasInteractionApi | null>;
  onInteractionApiReady?: (api: CanvasInteractionApi | null) => void;
  clientToWorld: (clientX: number, clientY: number) => WorldPosition | null;
  flushPendingClickSelection: () => void;
  selectedIdsRef: MutableRefObject<Set<string>>;
  applyBoxSelection: (
    updater: Set<string> | ((prev: Set<string>) => Set<string>),
  ) => void;
  applyViewport: (viewport: CanvasViewport, meta?: CanvasViewportChangeMeta) => void;
  cancelActiveGesture?: () => boolean;
  requestTileResetSize: (nodeId: string) => void;
  zoomTo100?: () => void;
}) {
  const {
    canvasInteractionRef,
    onInteractionApiReady,
    clientToWorld,
    flushPendingClickSelection,
    selectedIdsRef,
    applyBoxSelection,
    applyViewport,
    requestTileResetSize,
    zoomTo100,
    cancelActiveGesture,
  } = opts;

  useEffect(() => {
    const api: CanvasInteractionApi = {
      clientToWorld,
      flushPendingClickSelection,
      getSelectedNodeIds: () => selectedIdsRef.current,
      applyBoxSelection,
      applyViewport,
      requestTileResetSize,
      zoomTo100,
      cancelActiveGesture,
    };
    if (canvasInteractionRef) canvasInteractionRef.current = api;
    onInteractionApiReady?.(api);
    return () => {
      if (canvasInteractionRef?.current === api) canvasInteractionRef.current = null;
      onInteractionApiReady?.(null);
    };
  }, [
    canvasInteractionRef,
    onInteractionApiReady,
    clientToWorld,
    flushPendingClickSelection,
    selectedIdsRef,
    applyBoxSelection,
    applyViewport,
    requestTileResetSize,
    zoomTo100,
    cancelActiveGesture,
  ]);
}
