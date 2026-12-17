/**
 * 画布连线与端口 UI — domain 层公开 API
 *
 * 职责：导出几何/视觉/交互/profiles/hooks 全部公开接口。
 * 上游：无。
 * 下游：components/canvas-connector/、业务画布。
 */

// ── 类型 ──
export type {
  CanvasConnectorProfile,
  CanvasConnectorPortGeometry,
  CanvasConnectorCanvasKind,
  LinkDragPhase,
  PortVisualState,
  EdgeRenderInput,
  PortSizingMode,
} from "./types";

// ── 几何 ──
export { computeEdgeWorldBezier } from "./geometry/computeEdgeWorldBezier";
export type { ComputeEdgeWorldBezierInput } from "./geometry/computeEdgeWorldBezier";
export { computeEdgeScreenBezier } from "./geometry/computeEdgeScreenBezier";
export type { CanvasEdgeScreenBezier, ComputeEdgeScreenBezierInput } from "./geometry/computeEdgeScreenBezier";
export { buildPortStubBezierPath } from "./geometry/edgePortStubBezier";
export { edgeStrokeScreenPx, edgeStrokeWorldPx } from "./geometry/edgeStrokeWidth";
export type { PortStubBezierGeom } from "./geometry/edgePortStubBezier";
export {
  inputPortCenterWorld,
  inputPortCenterOffsetY,
  outputPortCenterWorld,
  resolvePortLayoutRegion,
  resolvePortWorldDiameter,
  resolvePortBorderWorldPx,
  screenConstantViewportDivisor,
  portNodeScaleFactor,
  outputPortWorldX,
  outputPortWorldY,
  inputPortWorldX,
} from "./geometry/portAnchor";
export type { PortLayoutRegion } from "./geometry/portAnchor";

// ── 视觉 ──
export {
  INPUT_PORT_SIZE_PX,
  OUTPUT_PORT_SIZE_PX,
  PORT_HOVER_SCALE,
  PORT_HOVER_TRANSITION,
  PORT_HIT_SLOP_PX,
  INPUT_PORT_CLUSTER_MIN_COUNT,
  INPUT_PORT_CLUSTER_TRANSITION,
  INPUT_PORT_CLUSTER_LEAVE_DELAY_MS,
  INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_SCREEN_PX,
  INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_WORLD_MAX_PX,
  INPUT_PORT_LEFT_PX,
  OUTPUT_PORT_RIGHT_PX,
  INPUT_PORT_TOP_BIAS_PX,
  EDGE_HIT_WIDTH_PX,
  EDGE_STROKE_MIN_SCREEN_PX,
  EDGE_VISIBLE_WIDTH_PX,
  EDGE_SELECTED_WIDTH_PX,
  EDGE_SUBMIT_BADGE_CRAWL_WIDTH_PX,
  EDGE_SUBMIT_BADGE_CRAWL_LEN,
  EDGE_SUBMIT_BADGE_TRAVEL_START,
  EDGE_SUBMIT_BADGE_TRAVEL_END,
  EDGE_SUBMIT_BADGE_DURATION_SEC,
  EDGE_SUBMIT_BADGE_KEY_TIMES,
  EDGE_SUBMIT_BADGE_PAD_X_PX,
  EDGE_SUBMIT_BADGE_PAD_Y_PX,
  EDGE_SUBMIT_BADGE_ARROW_SIZE_PX,
  EDGE_SUBMIT_BADGE_LABEL_MAX_CHARS,
  CONTROL_OFFSET_MIN,
  EDGE_PORT_STUB_PX,
  EDGE_PORT_REACH_MIN_PX,
  EDGE_PORT_REACH_MIN_RATIO,
  LINK_PREVIEW_DASH,
  DETACH_CANCEL_ARM_THRESHOLD_PX,
  PORT_COLORS,
  EDGE_COLORS,
} from "./visual/tokens";

// ── 交互 ──
export {
  DATA_ATTR_PORT,
  DATA_ATTR_INPUT_PORT,
  DATA_ATTR_OUTPUT_PORT,
  DATA_ATTR_NODE_ID,
  DATA_ATTR_PORT_INDEX,
  DATA_ATTR_PORT_ENABLED,
  DATA_ATTR_EDGE_HIT,
  DATA_ATTR_EDGE_SUBMIT_BADGE,
  queryInputPort,
  queryOutputPort,
} from "./interaction/portDomContract";
export { resolvePortTargetFromPointer } from "./interaction/resolvePortTargetFromPointer";
export {
  occupiedInputPortIndices,
  resolveNodeBodyInputPort,
} from "./interaction/resolveNodeBodyInputPort";
export type {
  PublishedNodeBodyPorts,
  NodeBodyDropResolution,
} from "./interaction/resolveNodeBodyInputPort";
export {
  startLinkDrag,
  moveLinkDrag,
  detachEdgeForReconnect,
  armDetachCancel,
  cancelDetach,
} from "./interaction/linkDragMachine";
export type { LinkDragState } from "./interaction/linkDragMachine";

export {
  formatCanvasEdgeSubmitBadgeLabel,
  clipCanvasEdgeSubmitBadgeDisplayLabel,
  svgSafeEdgeSubmitPathId,
} from "./edgeSubmitBadge";
export type {
  CanvasEdgeSubmitBadge,
  CanvasEdgeSubmitBadgeKind,
  CanvasEdgeSubmitBadgeLabelTemplates,
} from "./edgeSubmitBadge";

export {
  parseSubmitBadgeKeyTimes,
  cubicBezierEase,
  submitBadgeProgressKeyPoints,
  tAtCycleElapsed,
  cycleElapsedMsForProgress,
  nearestPathProgress,
  clientToSvgPoint,
  clampSubmitBadgeProgress,
  crawlDashOffsetForProgress,
  crawlTipProgress,
  pathTangentAngleDeg,
} from "./submitBadgeMotion";
export type { PathPointSampler } from "./submitBadgeMotion";

// ── Hooks ──
export { useCanvasLinkGesture } from "./hooks/useCanvasLinkGesture";
export { createPortVisualStore } from "./portVisualStore";
export type { PortVisualStore, PortVisualSnapshot, PortHoverPort } from "./portVisualStore";
export type {
  UseCanvasLinkGestureOptions,
  UseCanvasLinkGestureReturn,
  CanvasLinkDragState,
  CanvasLinkGestureInteraction,
  CanvasLinkGestureAdapter,
} from "./hooks/useCanvasLinkGesture";
