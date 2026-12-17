import "./styles.css";

export { InfiniteCanvas } from "./InfiniteCanvas";
export type {
  CanvasEdge,
  CanvasHistoryGesture,
  CanvasInteractionApi,
  CanvasInteractionPolicy,
  CanvasNode,
  CanvasNodeDetailTier,
  CanvasNodeSilhouetteKind,
  CanvasNodeSilhouetteVm,
  CanvasSelection,
  CanvasTileResizeMode,
  CanvasViewport,
  CanvasViewportChangeMeta,
  EdgeRenderProps,
  InfiniteCanvasProps,
  NodeRenderProps,
  NodeResizeCommit,
  WorldPosition,
} from "./types";
export {
  CANVAS_MAX_SCALE,
  CANVAS_MIN_SCALE,
  CANVAS_TILE_RESIZE_MIN_HEIGHT,
  CANVAS_TILE_RESIZE_MIN_WIDTH,
  CONTENT_BOUNDS_PADDING,
  DENSE_GRAPH_CANVAS_MIN_SCALE,
} from "./constants";
export { clampCanvasViewportToBounds } from "./core/canvasViewportPolicy";
export { viewportToCenterTileBounds } from "./utils/canvasMath";
export {
  buildCanvasEdgePortGeometryKey,
  previewCanvasEdgePortGeometryLog,
} from "./render/edgeLod";
export { CanvasNodeBusyBusContext } from "./render/canvasNodeBusyBus";
export { useCanvasViewportScale } from "./canvas-chrome/CanvasViewportScaleContext";
export { flashCanvasNode } from "./canvas-chrome/flashCanvasNode";
export { CanvasTileBorderResizeHandles } from "./canvas-chrome/CanvasTileBorderResizeHandles";
export { default as CanvasNodeShell } from "./components/canvas/CanvasNodeShell";
export { default as CanvasNodeEditableTitle } from "./components/canvas/CanvasNodeEditableTitle";
export type { CanvasNodeEditableTitleProps } from "./components/canvas/CanvasNodeEditableTitle";
export { MediaNodeTileShell } from "./components/media-canvas/MediaNodeTileShell";
export { CanvasNodeEmptyIcon } from "./components/media-canvas/CanvasNodeEmptyIcon";
export { CanvasBezierEdge } from "./components/canvas-connector/CanvasBezierEdge";
export type { CanvasBezierEdgeProps } from "./components/canvas-connector/CanvasBezierEdge";
export { CanvasLinkDragPreview } from "./components/canvas-connector/CanvasLinkDragPreview";
export { CanvasNodeInputPorts } from "./components/canvas-connector/CanvasNodeInputPorts";
export type { CanvasNodeInputPortsProps } from "./components/canvas-connector/CanvasNodeInputPorts";
export { CanvasNodeOutputPort } from "./components/canvas-connector/CanvasNodeOutputPort";
export { getInputPortExpansion } from "./components/canvas-connector/inputClusterMotion";
export { INPUT_PORT_CLUSTER_MIN_COUNT } from "./domain/canvas-connector/visual/tokens";
export type {
  PortVisualStore,
  PortVisualSnapshot,
  PortHoverPort,
} from "./domain/canvas-connector/portVisualStore";
export { computeEdgeScreenBezier } from "./domain/canvas-connector/geometry/computeEdgeScreenBezier";
export { inputPortWorldY, clampPortIndex } from "./domain/canvas-connector/geometry/portDistribution";
export type { CanvasConnectorProfile, PortEdgeDto as CanvasPortEdge } from "./domain/canvas-connector/types";
export { useInfiniteCanvasDragHost } from "./hooks/useInfiniteCanvasDragHost";
export type {
  InfiniteCanvasDragPositionMap,
  UseInfiniteCanvasDragHostParams,
  UseInfiniteCanvasDragHostResult,
} from "./hooks/useInfiniteCanvasDragHost";
export { useCanvasLinkGesture } from "./domain/canvas-connector/hooks/useCanvasLinkGesture";
export type {
  CanvasLinkGestureAdapter,
  CanvasLinkGestureInteraction,
  CanvasLinkGestureSession,
  CanvasLinkIntent,
  UseCanvasLinkGestureOptions,
} from "./domain/canvas-connector/hooks/useCanvasLinkGesture";
export { canvasPerfReset, canvasPerfSnapshot, setCanvasPerfEnabled } from "./core/canvasPerfProbe";
export { setCanvasDiagnostics } from "./core/diagnostics";
export { setCanvasHostServices } from "./core/hostServices";
