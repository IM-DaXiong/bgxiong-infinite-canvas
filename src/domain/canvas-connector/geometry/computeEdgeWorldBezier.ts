/**
 * 画布连线几何 SSOT — 世界坐标贝塞尔（§3.5 · 冻结）
 *
 * 端点 = inputPortCenterWorld / outputPortCenterWorld（与 DOM 圆点中心同源）。
 * path = 单段圆滑三次贝塞尔（先平伸再弧弯；reach 随 horizK 缩短，见 edgePortStubBezier）。
 */

import type { CanvasConnectorProfile, EdgeRenderInput } from "../types";
import {
  inputPortCenterWorld,
  outputPortCenterWorld,
  type PortLayoutRegion,
} from "./portAnchor";
import { buildPortStubBezierPath } from "./edgePortStubBezier";

/** computeEdgeWorldBezier 输入 */
export type ComputeEdgeWorldBezierInput = {
  fromNode: { x: number; y: number; width: number; height: number };
  toNode: { x: number; y: number; width: number; height: number };
  fromProfile: CanvasConnectorProfile;
  toProfile: CanvasConnectorProfile;
  toPortIndex: number;
  visibleInputPortCount: number;
  /** 画布缩放（端口 screen-constant 尺寸时圆心世界坐标随 scale 变化） */
  scale?: number;
  fromPortLayout?: PortLayoutRegion;
  toPortLayout?: PortLayoutRegion;
  /** Rust IPC portYs[toPortIndex]（相对节点顶，优先于本地 inputPortWorldY） */
  toPortCenterYOffset?: number;
  /** Current expansion of the target inputs, from the cluster (0) to individual ports (1). */
  inputPortExpansion?: number;
};

/**
 * 计算世界坐标贝塞尔曲线端点、stub 与控制点。
 */
export function computeEdgeWorldBezier(input: ComputeEdgeWorldBezierInput): EdgeRenderInput {
  const {
    fromNode,
    toNode,
    fromProfile,
    toProfile,
    toPortIndex,
    visibleInputPortCount,
    scale = 1,
    fromPortLayout,
    toPortLayout,
    toPortCenterYOffset,
  } = input;

  const fromCenter = outputPortCenterWorld({
    nodeX: fromNode.x,
    nodeY: fromNode.y,
    nodeWidth: fromNode.width,
    nodeHeight: fromNode.height,
    profile: fromProfile,
    layout: fromPortLayout,
  });

  const toCenter = inputPortCenterWorld({
    nodeX: toNode.x,
    nodeY: toNode.y,
    nodeWidth: toNode.width,
    nodeHeight: toNode.height,
    portIndex: toPortIndex,
    visibleCount: visibleInputPortCount,
    profile: toProfile,
    layout: toPortLayout,
    portCenterYOffset: toPortCenterYOffset,
    inputPortExpansion: input.inputPortExpansion,
    viewportScale: scale,
  });

  return buildPortStubBezierPath(fromCenter.x, fromCenter.y, toCenter.x, toCenter.y);
}
