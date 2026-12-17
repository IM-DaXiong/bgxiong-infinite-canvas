/**
 * 端口锚点几何 SSOT（§3.1 portAnchor.ts）
 *
 * 边端点与 DOM 圆点中心 **必须** 同源。
 * 圆点世界直径随 min(nodeW, nodeH) 同比缩放，保持与基准瓦片相同的感官比例。
 */

import { clampPortIndex, inputPortWorldY } from "./portDistribution";
import {
  INPUT_PORT_SIZE_PX,
  OUTPUT_PORT_SIZE_PX,
} from "../visual/tokens";
import type { CanvasConnectorProfile, PortSizingMode } from "../types";
import { canvasScreenConstantDivisor } from "../../../utils/canvasScreenConstant";

/** 端口分布区域（片段场景带等：锚点以下 layoutHeight 内分布） */
export type PortLayoutRegion = {
  anchorTopPx?: number;
  layoutHeight?: number;
};

export function resolvePortLayoutRegion(
  nodeHeight: number,
  region?: PortLayoutRegion,
): { anchorTopPx: number; layoutHeight: number } {
  const anchorTopPx = region?.anchorTopPx ?? 0;
  const layoutHeight = region?.layoutHeight ?? nodeHeight - anchorTopPx;
  return { anchorTopPx, layoutHeight: Math.max(1, layoutHeight) };
}

/** 节点 min 边长相对 profile 基准的缩放比 */
export function portNodeScaleFactor(
  nodeWidth: number,
  nodeHeight: number,
  referenceMinDimensionPx: number,
): number {
  const ref = Math.max(1, referenceMinDimensionPx);
  const minDim = Math.max(1, Math.min(nodeWidth, nodeHeight));
  return minDim / ref;
}

/**
 * screenConstant 视口除数：>=100% 用 scale（屏幕恒定）；<100% 封顶为 1（世界直径封顶，屏幕随画布缩小）。
 * 直径与 hit-slop 必须共用，禁止各写一遍 Math.max。
 */
export function screenConstantViewportDivisor(viewportScale: number): number {
  return canvasScreenConstantDivisor(viewportScale);
}

/**
 * 端口圆点世界直径（世界 px）。
 * screenConstant：屏幕 px = world * scale；>=100% 恒定 token，<100% 随画布缩小。
 * nodeScaled：另乘节点 min 边相对基准比。
 */
export function resolvePortWorldDiameter(
  tokenScreenPx: number,
  nodeWidth: number,
  nodeHeight: number,
  referenceMinDimensionPx: number,
  viewportScale = 1,
  portSizingMode: PortSizingMode = "nodeScaled",
): number {
  const vs = viewportScale > 0 ? viewportScale : 1;
  if (portSizingMode === "screenConstant") {
    return tokenScreenPx / screenConstantViewportDivisor(vs);
  }
  return (tokenScreenPx / vs) * portNodeScaleFactor(nodeWidth, nodeHeight, referenceMinDimensionPx);
}

/** tokens 文档同名：视口反缩放后的端口世界直径 */
export function portWorldDiameter(
  viewportScale: number,
  tokenScreenPx: number,
  nodeWidth: number,
  nodeHeight: number,
  referenceMinDimensionPx: number,
  portSizingMode: PortSizingMode = "nodeScaled",
): number {
  return resolvePortWorldDiameter(
    tokenScreenPx,
    nodeWidth,
    nodeHeight,
    referenceMinDimensionPx,
    viewportScale,
    portSizingMode,
  );
}

/** 端口描边世界线宽（随圆点同比缩放，基准 token 下约 1px） */
export function resolvePortBorderWorldPx(worldPortDiameter: number, refTokenPx = INPUT_PORT_SIZE_PX): number {
  return Math.max(1, worldPortDiameter / refTokenPx);
}

/**
 * 输入端口圆心相对节点左上角的 Y（世界 px）。
 */
export function inputPortCenterOffsetY(params: {
  portIndex: number;
  visibleCount: number;
  nodeWidth: number;
  nodeHeight: number;
  portReferenceMinDimensionPx: number;
  layout?: PortLayoutRegion;
  /** Rust IPC portYs 优先（与 derive 同源） */
  portCenterYOffset?: number;
  /** 0 为收拢圆心，1 为各自的端口位置。 */
  inputPortExpansion?: number;
  /** InfiniteCanvas viewport.scale；端口屏幕尺寸恒定 */
  viewportScale?: number;
  portSizingMode?: PortSizingMode;
}): { centerY: number; top: number; size: number } {
  const { anchorTopPx, layoutHeight } = resolvePortLayoutRegion(params.nodeHeight, params.layout);
  const size = resolvePortWorldDiameter(
    INPUT_PORT_SIZE_PX,
    params.nodeWidth,
    params.nodeHeight,
    params.portReferenceMinDimensionPx,
    params.viewportScale ?? 1,
    params.portSizingMode ?? "nodeScaled",
  );
  const idx = clampPortIndex(params.portIndex, params.visibleCount);
  const expandedY =
    params.portCenterYOffset ??
    anchorTopPx + inputPortWorldY(idx, params.visibleCount, layoutHeight);
  const clusterY = anchorTopPx + layoutHeight / 2;
  const centerY = clusterY + (expandedY - clusterY) * (params.inputPortExpansion ?? 1);
  return { centerY, top: centerY - size / 2, size };
}

/** 输入端口圆心（世界坐标）— 与 CanvasNodeInputPorts CSS 同源 */
export function inputPortCenterWorld(params: {
  nodeX: number;
  nodeY: number;
  nodeWidth: number;
  nodeHeight: number;
  portIndex: number;
  visibleCount: number;
  profile: CanvasConnectorProfile;
  layout?: PortLayoutRegion;
  portCenterYOffset?: number;
  /** 0 为收拢圆心，1 为各自的端口位置。 */
  inputPortExpansion?: number;
  viewportScale?: number;
}): { x: number; y: number } {
  const { centerY } = inputPortCenterOffsetY({
    portIndex: params.portIndex,
    visibleCount: params.visibleCount,
    nodeWidth: params.nodeWidth,
    nodeHeight: params.nodeHeight,
    portReferenceMinDimensionPx: params.profile.portReferenceMinDimensionPx,
    layout: params.layout,
    portCenterYOffset: params.portCenterYOffset,
    inputPortExpansion: params.inputPortExpansion,
    viewportScale: params.viewportScale,
    portSizingMode: params.profile.portSizingMode,
  });
  return { x: params.nodeX, y: params.nodeY + centerY };
}

/** 输出端口圆心（世界坐标）— 与 CanvasNodeOutputPort CSS 同源 */
export function outputPortCenterWorld(params: {
  nodeX: number;
  nodeY: number;
  nodeWidth: number;
  nodeHeight: number;
  profile: CanvasConnectorProfile;
  layout?: PortLayoutRegion;
}): { x: number; y: number } {
  const { anchorTopPx, layoutHeight } = resolvePortLayoutRegion(params.nodeHeight, params.layout);
  const x =
    params.nodeX +
    params.nodeWidth +
    params.profile.portGeometry.outputEdgeAnchorExtraX;
  const y = params.nodeY + anchorTopPx + layoutHeight / 2;
  return { x, y };
}

/** @deprecated 使用 outputPortCenterWorld */
export function outputPortWorldX(
  nodeX: number,
  nodeWidth: number,
  profile: CanvasConnectorProfile,
): number {
  return outputPortCenterWorld({
    nodeX,
    nodeY: 0,
    nodeWidth,
    nodeHeight: 1,
    profile,
  }).x;
}

/** @deprecated 使用 outputPortCenterWorld */
export function outputPortWorldY(nodeY: number, nodeHeight: number): number {
  return nodeY + nodeHeight / 2;
}

/** @deprecated 使用 inputPortCenterWorld */
export function inputPortWorldX(nodeX: number): number {
  return nodeX;
}
