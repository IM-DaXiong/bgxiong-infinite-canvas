/**
 * 端口水平伸出 + 圆滑三次贝塞尔 path 公式（SSOT）
 *
 * 单段 C：端口切线水平（INV-LINK-BEZIER-ADAPT-02）。
 * 朝向固定（INV-LINK-BEZIER-DIR）：输出 +X、输入 -X；夹 mid 只缩短不翻内侧。
 * reach 上限 = stub + controlOffset；再按 horizK = |dx|/(|dx|+|dy|) 缩短，消大竖直位移 S 过冲。
 * 禁止 L 直角硬折；禁止改 cy/cy2。
 */

import {
  CONTROL_OFFSET_MIN,
  EDGE_PORT_REACH_MIN_RATIO,
  EDGE_PORT_STUB_PX,
} from "../visual/tokens";

/** Output leaves +X; input arrives from -X. Not a public API (INV-LINK-BEZIER-DIR-04). */
const FROM_OUTWARD_X = 1;
const TO_OUTWARD_X = -1;

/**
 * Pull handle toward mid only when mid stays on the port's outward half-plane.
 */
function clampTowardMidIfSameSide(
  ideal: number,
  portX: number,
  midX: number,
  outward: number,
): number {
  if (outward > 0) {
    return midX >= portX ? Math.min(ideal, midX) : ideal;
  }
  return midX <= portX ? Math.max(ideal, midX) : ideal;
}

export type PortStubBezierGeom = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** 理想伸出锚（未中点夹紧）= x0 + reach */
  sx0: number;
  /** 理想伸入锚（未中点夹紧）= x1 - reach */
  sx1: number;
  cx: number;
  cy: number;
  cx2: number;
  cy2: number;
  pathD: string;
};

/**
 * 由两端点算控制点与 pathD（单段圆滑三次贝塞尔）。
 * @param stubPx 水平伸出分量（屏幕预览时传 EDGE_PORT_STUB_PX * scale）
 * @param controlOffset 弯弧手柄分量（屏幕预览时传 CONTROL_OFFSET_MIN * scale）
 */
export function buildPortStubBezierPath(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stubPx: number = EDGE_PORT_STUB_PX,
  controlOffset: number = CONTROL_OFFSET_MIN,
): PortStubBezierGeom {
  const stub =
    x1 > x0 ? Math.min(stubPx, Math.max(0, (x1 - x0) / 4)) : stubPx;
  const maxReach = stub + controlOffset;
  const adx = Math.abs(x1 - x0);
  const ady = Math.abs(y1 - y0);
  const denom = adx + ady;
  const horizK = denom <= 0 ? 1 : adx / denom;
  const minReach = maxReach * EDGE_PORT_REACH_MIN_RATIO;
  const reach = Math.min(maxReach, Math.max(minReach, maxReach * horizK));

  const sx0 = x0 + FROM_OUTWARD_X * reach;
  const sx1 = x1 + TO_OUTWARD_X * reach;
  const midX = (x0 + x1) / 2;
  const cx = clampTowardMidIfSameSide(sx0, x0, midX, FROM_OUTWARD_X);
  const cx2 = clampTowardMidIfSameSide(sx1, x1, midX, TO_OUTWARD_X);

  const pathD = `M ${x0} ${y0} C ${cx} ${y0} ${cx2} ${y1} ${x1} ${y1}`;

  return {
    x0,
    y0,
    x1,
    y1,
    sx0,
    sx1,
    cx,
    cy: y0,
    cx2,
    cy2: y1,
    pathD,
  };
}
