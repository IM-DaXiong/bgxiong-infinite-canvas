/**
 * 端口视觉状态归一化（§3.1 portVisualState）
 */

import {
  PORT_COLORS,
  PORT_HOVER_SCALE,
  PORT_HOVER_TRANSITION,
  PORT_HIT_SLOP_PX,
  INPUT_PORT_SIZE_PX,
  OUTPUT_PORT_SIZE_PX,
  INPUT_PORT_CLUSTER_TRANSITION,
  INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_SCREEN_PX,
  INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_WORLD_MAX_PX,
  inputPortCenterOffsetY,
  resolvePortBorderWorldPx,
  resolvePortLayoutRegion,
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

/** screenConstant 且缩放下：收拢集合圆触发器的透明命中世界直径；否则 null */
export function resolveInputClusterZoomOutHitWorld(
  viewportScale: number,
  portSizingMode: PortSizingMode,
): number | null {
  if (portSizingMode !== "screenConstant") return null;
  if (!Number.isFinite(viewportScale) || viewportScale <= 0 || viewportScale >= 1) return null;
  return Math.min(
    INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_SCREEN_PX / viewportScale,
    INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_WORLD_MAX_PX,
  );
}

/** 输入端口单点外层单圆环样式（实心圆 + 1 环，与集合多环区分） */
export function getInputPortSingleRingStyle(params: {
  worldDiameter: number;
  occupied: boolean;
  isHoveredWhilePending: boolean;
  isNodeSelected?: boolean;
}): CSSProperties {
  const { worldDiameter, occupied, isHoveredWhilePending, isNodeSelected = false } = params;
  const bw = resolvePortBorderWorldPx(worldDiameter);
  const accent = occupied || isHoveredWhilePending || isNodeSelected;
  const ringDiameter = worldDiameter + bw * 4.5;
  const ringColor = accent
    ? "color-mix(in srgb, var(--accent) 76%, transparent)"
    : "color-mix(in srgb, var(--text2) 50%, transparent)";
  return {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: ringDiameter,
    height: ringDiameter,
    borderRadius: 999,
    border: `${bw}px solid ${ringColor}`,
    boxSizing: "border-box",
    transform: "translate(-50%, -50%)",
    pointerEvents: "none",
  };
}

export type InputPortClusterStyles = {
  clusterCenterY: number;
  worldDiameter: number;
  trigger: CSSProperties;
  core: CSSProperties;
  rings: readonly CSSProperties[];
  strip: CSSProperties;
};

/**
 * 计算可展开输入端口集合（visibleCount >= threshold）的收拢集合圆（实心圆 + 3 层同心环）
 * 与展开态左侧端口竖条保活热区样式。
 */
export function getInputPortClusterStyles(params: {
  visibleCount: number;
  nodeWidth: number;
  nodeHeight: number;
  portReferenceMinDimensionPx: number;
  viewportScale?: number;
  portSizingMode?: PortSizingMode;
  hasOccupied: boolean;
  isNodeSelected?: boolean;
  disabled?: boolean;
  collapsed: boolean;
  anchorTopPx?: number;
  fullNodeHeight?: number;
}): InputPortClusterStyles {
  const {
    visibleCount,
    nodeWidth,
    nodeHeight,
    portReferenceMinDimensionPx,
    viewportScale = 1,
    portSizingMode = "nodeScaled",
    hasOccupied,
    isNodeSelected = false,
    disabled = false,
    collapsed,
    anchorTopPx = 0,
    fullNodeHeight,
  } = params;

  const layout: PortLayoutRegion | undefined =
    anchorTopPx > 0 ? { anchorTopPx, layoutHeight: nodeHeight } : undefined;
  const geomNodeHeight = fullNodeHeight ?? (anchorTopPx > 0 ? anchorTopPx + nodeHeight : nodeHeight);
  const resolvedRegion = resolvePortLayoutRegion(geomNodeHeight, layout);
  // H01：收拢圆心始终锚定在节点左侧端口区域的实际中点，不随矮节点溢出到节点外部
  const clusterCenterY = resolvedRegion.anchorTopPx + resolvedRegion.layoutHeight / 2;

  const size = resolvePortWorldDiameter(
    INPUT_PORT_SIZE_PX,
    nodeWidth,
    geomNodeHeight,
    portReferenceMinDimensionPx,
    viewportScale,
    portSizingMode,
  );
  const bw = resolvePortBorderWorldPx(size);
  const worldSlop = resolveHitSlopWorld(viewportScale);

  const firstPort = inputPortCenterOffsetY({
    portIndex: 0,
    visibleCount,
    nodeWidth,
    nodeHeight: geomNodeHeight,
    portReferenceMinDimensionPx,
    viewportScale,
    portSizingMode,
    layout,
  });
  const lastPort = inputPortCenterOffsetY({
    portIndex: Math.max(0, visibleCount - 1),
    visibleCount,
    nodeWidth,
    nodeHeight: geomNodeHeight,
    portReferenceMinDimensionPx,
    viewportScale,
    portSizingMode,
    layout,
  });

  const outerRingDiameter = size * 2.85;
  const zoomOutHit = resolveInputClusterZoomOutHitWorld(viewportScale, portSizingMode);
  const triggerHitSize = Math.max(outerRingDiameter + 2 * worldSlop, zoomOutHit ?? 0);

  const showAccent = hasOccupied || isNodeSelected;
  const hollowSelected = isNodeSelected && !hasOccupied;
  const coreBackground = hasOccupied
    ? PORT_COLORS.fillAccent
    : hollowSelected
      ? "transparent"
      : PORT_COLORS.fillIdle;
  const coreRingW = portRingWidth(size, hollowSelected);
  const coreRingColor = portRingColor(hollowSelected, hasOccupied);

  const ringSpecs: readonly { scale: number; borderScale: number; accentAlpha: number; idleAlpha: number }[] = [
    { scale: 1.65, borderScale: 1, accentAlpha: 88, idleAlpha: 72 },
    { scale: 2.25, borderScale: 1, accentAlpha: 56, idleAlpha: 46 },
    { scale: 2.85, borderScale: 0.9, accentAlpha: 32, idleAlpha: 28 },
  ];

  const rings: CSSProperties[] = ringSpecs.map((spec) => {
    const d = size * spec.scale;
    const w = Math.max(0.75, bw * spec.borderScale);
    const color = showAccent
      ? `color-mix(in srgb, var(--accent) ${spec.accentAlpha}%, transparent)`
      : `color-mix(in srgb, var(--text2) ${spec.idleAlpha}%, transparent)`;
    return {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: d,
      height: d,
      borderRadius: 999,
      border: `${w}px solid ${color}`,
      boxSizing: "border-box",
      transform: "translate(-50%, -50%)",
      pointerEvents: "none",
    };
  });

  const padY = Math.max(size * 1.4, worldSlop * 2.5);
  const stripTop = Math.min(clusterCenterY, firstPort.centerY) - padY;
  const stripBottom = Math.max(clusterCenterY, lastPort.centerY) + padY;
  const divisor = screenConstantViewportDivisor(viewportScale);
  const stripWidth = Math.max(size + 2 * worldSlop + size * 1.6, 26 / divisor);

  return {
    clusterCenterY,
    worldDiameter: size,
    trigger: {
      position: "absolute",
      left: -triggerHitSize / 2,
      top: clusterCenterY - triggerHitSize / 2,
      zIndex: 5,
      width: triggerHitSize,
      height: triggerHitSize,
      borderRadius: 999,
      border: "none",
      backgroundColor: "transparent",
      padding: 0,
      boxSizing: "border-box",
      cursor: disabled ? "not-allowed" : "pointer",
      pointerEvents: collapsed ? "auto" : "none",
      opacity: collapsed ? 1 : 0,
      transform: collapsed ? "scale(1)" : "scale(1.22)",
      transformOrigin: "center",
      transition: INPUT_PORT_CLUSTER_TRANSITION,
    },
    core: {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: size,
      height: size,
      borderRadius: 999,
      backgroundColor: coreBackground,
      backgroundClip: "content-box",
      boxSizing: "border-box",
      boxShadow: `inset 0 0 0 ${coreRingW}px ${coreRingColor}`,
      transform: "translate(-50%, -50%)",
      pointerEvents: "none",
    },
    rings,
    strip: {
      position: "absolute",
      left: -stripWidth / 2,
      top: stripTop,
      width: stripWidth,
      height: Math.max(stripWidth, stripBottom - stripTop),
      zIndex: 3,
      borderRadius: stripWidth / 2,
      backgroundColor: "transparent",
      pointerEvents: collapsed ? "none" : "auto",
    },
  };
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
  /** 可收拢集合态下是否处于收拢状态（undefined 表示非集合模式） */
  collapsed?: boolean;
  /** 收拢态相对展开位置的 Y 偏移（world px） */
  collapseOffsetY?: number;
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
    collapsed,
    collapseOffsetY = 0,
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

  const inClusterMode = collapsed !== undefined;
  const hoverTransform = inClusterMode
    ? collapsed
      ? `translateY(${collapseOffsetY}px) scale(0.75)`
      : `translateY(0px) scale(${pointerHovered ? PORT_HOVER_SCALE : 1})`
    : composePortHoverTransform(undefined, pointerHovered);

  return {
    position: "absolute",
    left: -hitSize / 2,
    top: top - worldSlop,
    zIndex: 4,
    width: hitSize,
    height: hitSize,
    borderRadius: 999,
    border: "none",
    overflow: "visible",
    // React 19: do not mix shorthand `background` with `backgroundClip`.
    backgroundColor: background,
    backgroundClip: "content-box",
    cursor: disabled ? "not-allowed" : "crosshair",
    padding: worldSlop,
    boxSizing: "border-box",
    transform: hoverTransform,
    transformOrigin: "center",
    transition: inClusterMode ? INPUT_PORT_CLUSTER_TRANSITION : PORT_HOVER_TRANSITION,
    boxShadow: shadows.join(", "),
    ...(inClusterMode
      ? {
          opacity: collapsed ? 0 : 1,
          pointerEvents: collapsed ? "none" : "auto",
        }
      : null),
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
