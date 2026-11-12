/**
 * 端口视觉状态归一化（§3.1 portVisualState）
 */

import {
  PORT_COLORS,
  PORT_HOVER_SCALE,
  PORT_HOVER_TRANSITION,
  PORT_HIT_SLOP_PX,
  OUTPUT_PORT_SIZE_PX,
  inputPortCenterOffsetY,
  resolvePortBorderWorldPx,
  resolvePortWorldDiameter,
  screenConstantViewportDivisor,
  type PortLayoutRegion,
  type PortSizingMode,
} from "../../domain/canvas-connector/index";

import type { CSSProperties } from "react";

function composePortHoverTransform(
  baseTransform: string | undefined,
  pointerHovered: boolean,
): string | undefined {
  const scale = `scale(${pointerHovered ? PORT_HOVER_SCALE : 1})`;
  if (!baseTransform) return scale;
  return `${baseTransform} ${scale}`;
}

/** screen px slop → world px（与 screenConstant 直径同用 divisor SSOT） */
function resolveHitSlopWorld(viewportScale: number): number {
  return PORT_HIT_SLOP_PX / screenConstantViewportDivisor(viewportScale);
}

/** 端口交互视觉状态 */
export type PortInteractionVisual = {
  disabled?: boolean;
  connectFromNodeId?: string | null;
  hoverPort?: { nodeId: string; portIndex: number } | null;
};

function portRingColor(hollow: boolean, accent: boolean): string {
  if (accent) return "var(--accent)";
  if (hollow) return "var(--accent)";
  return "color-mix(in srgb, var(--text2) 45%, transparent)";
}

function portRingWidth(worldSize: number, hollow: boolean): number {
  const w = resolvePortBorderWorldPx(worldSize);
  return hollow ? Math.max(1.5, w * 2) : w;
}

/**
 * 计算输入端口圆点的 CSS 样式。
 */
export function getInputPortStyle(params: {
  portIndex: number;
  visibleCount: number;
  nodeWidth: number;
  nodeHeight: number;
  portReferenceMinDimensionPx: number;
  /** InfiniteCanvas viewport.scale；端口屏幕尺寸恒定 */
  viewportScale?: number;
  portSizingMode?: PortSizingMode;
  occupied: boolean;
  isHoveredWhilePending: boolean;
  /** pointer hover：视觉放大，不改世界直径 */
  pointerHovered?: boolean;
  isNodeSelected?: boolean;
  disabled?: boolean;
  anchorTopPx?: number;
  fullNodeHeight?: number;
  portCenterYOffset?: number;
}): CSSProperties {
  const {
    portIndex,
    visibleCount,
    nodeWidth,
    nodeHeight,
    portReferenceMinDimensionPx,
    viewportScale = 1,
    portSizingMode = "nodeScaled",
    occupied,
    isHoveredWhilePending,
    pointerHovered = false,
    isNodeSelected = false,
    disabled,
    anchorTopPx = 0,
    fullNodeHeight,
    portCenterYOffset,
  } = params;

  const layout: PortLayoutRegion | undefined =
    anchorTopPx > 0 ? { anchorTopPx, layoutHeight: nodeHeight } : undefined;
  const geomNodeHeight = fullNodeHeight ?? (anchorTopPx > 0 ? anchorTopPx + nodeHeight : nodeHeight);
  const { top, size } = inputPortCenterOffsetY({
    portIndex,
    visibleCount,
    nodeWidth,
    nodeHeight: geomNodeHeight,
    portReferenceMinDimensionPx,
    viewportScale,
    portSizingMode,
    layout,
    portCenterYOffset,
  });

  const hollowSelected = isNodeSelected && !occupied;
  const showAccent = isHoveredWhilePending || occupied;

  let background: string;
  if (showAccent) {
    background = isHoveredWhilePending ? PORT_COLORS.fillPendingHover : PORT_COLORS.fillAccent;
  } else if (hollowSelected) {
    background = "transparent";
  } else {
    background = PORT_COLORS.fillIdle;
  }

  const ringW = portRingWidth(size, hollowSelected);
  const ringColor = portRingColor(hollowSelected, showAccent);
  const accentRing = resolvePortBorderWorldPx(size) * 2;
  const worldSlop = resolveHitSlopWorld(viewportScale);
  const hitSize = size + 2 * worldSlop;

  const shadows: string[] = [`inset 0 0 0 ${ringW}px ${ringColor}`];
  if (isNodeSelected && occupied) {
    shadows.push(`0 0 0 ${accentRing}px ${PORT_COLORS.fillAccent}`);
  }

  return {
    position: "absolute",
    left: -hitSize / 2,
    top: top - worldSlop,
    zIndex: 3,
    width: hitSize,
    height: hitSize,
    borderRadius: 999,
    border: "none",
    // React 19: do not mix shorthand `background` with `backgroundClip`.
    backgroundColor: background,
    backgroundClip: "content-box",
    cursor: disabled ? "not-allowed" : "crosshair",
    padding: worldSlop,
    boxSizing: "border-box",
    transform: composePortHoverTransform(undefined, pointerHovered),
    transformOrigin: "center",
    transition: PORT_HOVER_TRANSITION,
    boxShadow: shadows.join(", "),
  };
}

/**
 * 计算输出端口圆点的 CSS 样式。
 */
export function getOutputPortStyle(params: {
  nodeWidth: number;
  nodeHeight: number;
  portReferenceMinDimensionPx: number;
  /** InfiniteCanvas viewport.scale；端口屏幕尺寸恒定 */
  viewportScale?: number;
  portSizingMode?: PortSizingMode;
  isActive: boolean;
  hasOutgoingEdge?: boolean;
  /** pointer hover：视觉放大，不改世界直径 */
  pointerHovered?: boolean;
  isNodeSelected?: boolean;
  disabled?: boolean;
  anchorTopPx?: number;
  /** 锚点以下区域高度（片段参考图出边等）；缺省与 nodeHeight 同 */
  layoutHeight?: number;
}): CSSProperties {
  const {
    nodeWidth,
    nodeHeight,
    portReferenceMinDimensionPx,
    viewportScale = 1,
    portSizingMode = "nodeScaled",
    isActive,
    hasOutgoingEdge = false,
    pointerHovered = false,
    isNodeSelected = false,
    disabled,
    anchorTopPx = 0,
    layoutHeight,
  } = params;
  const regionH = layoutHeight ?? nodeHeight;
  const size = resolvePortWorldDiameter(
    OUTPUT_PORT_SIZE_PX,
    nodeWidth,
    nodeHeight,
    portReferenceMinDimensionPx,
    viewportScale,
    portSizingMode,
  );
  const selectedHollow = isNodeSelected && !hasOutgoingEdge && !isActive;

  const showAccent = isActive || hasOutgoingEdge;
  let background: string;
  if (showAccent) {
    background = PORT_COLORS.fillAccent;
  } else if (selectedHollow) {
    background = PORT_COLORS.fillIdle;
  } else {
    background = PORT_COLORS.fillIdle;
  }

  const ringW = portRingWidth(size, selectedHollow);
  const ringColor = portRingColor(selectedHollow, showAccent);
  const hollowRing = resolvePortBorderWorldPx(size);
  const worldSlop = resolveHitSlopWorld(viewportScale);
  const hitSize = size + 2 * worldSlop;

  const shadows: string[] = [`inset 0 0 0 ${ringW}px ${ringColor}`];
  if (selectedHollow) {
    shadows.push(
      `0 0 0 ${hollowRing}px ${PORT_COLORS.fillAccent}`,
      `0 ${size * 0.4}px ${size * 1.2}px rgba(0, 0, 0, 0.2)`,
    );
  }

  const verticalCenter: Pick<CSSProperties, "top" | "transform"> =
    anchorTopPx > 0
      ? { top: anchorTopPx + regionH / 2 - hitSize / 2 }
      : { top: "50%", transform: "translateY(-50%)" };

  return {
    position: "absolute",
    right: -hitSize / 2,
    ...verticalCenter,
    transform: composePortHoverTransform(verticalCenter.transform, pointerHovered),
    transformOrigin: "center",
    transition: PORT_HOVER_TRANSITION,
    zIndex: 30,
    width: hitSize,
    height: hitSize,
    borderRadius: 999,
    border: "none",
    backgroundColor: background,
    backgroundClip: "content-box",
    cursor: disabled ? "not-allowed" : "crosshair",
    padding: worldSlop,
    opacity: disabled ? 0.6 : 1,
    boxSizing: "border-box",
    pointerEvents: "auto",
    boxShadow: shadows.join(", "),
  };
}
