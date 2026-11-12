/**
 * 画布连线几何 — 屏幕坐标贝塞尔（薄包装）
 *
 * 职责：world → screen 投影（仅乘 scale + offset）。
 * 上游：computeEdgeWorldBezier。
 * 下游：canvas-edge-selection、CanvasLinkDragPreview。
 *
 * p0..p3 = 端口到端口单段三次贝塞尔（全程圆滑，无 L stub）。
 */

import { computeEdgeWorldBezier } from "./computeEdgeWorldBezier";
import type { ComputeEdgeWorldBezierInput } from "./computeEdgeWorldBezier";

/** 屏幕坐标贝塞尔四点（端点 + 两个控制点） */
export type CanvasEdgeScreenBezier = {
  p0: { x: number; y: number };
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  p3: { x: number; y: number };
};

/** computeEdgeScreenBezier 输入 */
export type ComputeEdgeScreenBezierInput = ComputeEdgeWorldBezierInput & {
  scale: number;
  offsetX: number;
  offsetY: number;
};

/**
 * 计算屏幕坐标贝塞尔四点（端点 + 两个控制点）。
 *
 * 先调 computeEdgeWorldBezier 得到世界坐标，再乘 scale + offset。
 */
export function computeEdgeScreenBezier(input: ComputeEdgeScreenBezierInput): CanvasEdgeScreenBezier {
  const { scale, offsetX, offsetY, ...worldInput } = input;
  const world = computeEdgeWorldBezier({ ...worldInput, scale });

  return {
    p0: { x: world.x0 * scale + offsetX, y: world.y0 * scale + offsetY },
    p1: { x: world.cx * scale + offsetX, y: world.cy * scale + offsetY },
    p2: { x: world.cx2 * scale + offsetX, y: world.cy2 * scale + offsetY },
    p3: { x: world.x1 * scale + offsetX, y: world.y1 * scale + offsetY },
  };
}
