/**
 * 连线拖拽预览组件（§4.3 · 冻结）
 *
 * 职责：拖线中虚线预览；fixed 全屏 SVG。
 * 上游：domain/canvas-connector buildPortStubBezierPath（与已连边同源）。
 * 下游：业务画布。
 *
 * INV-LINK-UI-02：单段圆滑贝塞尔与 computeEdgeWorldBezier 同一公式。
 */

import React, { useEffect, useRef } from "react";
import {
  buildPortStubBezierPath,
  CONTROL_OFFSET_MIN,
  EDGE_PORT_STUB_PX,
  EDGE_VISIBLE_WIDTH_PX,
  LINK_PREVIEW_DASH,
  edgeStrokeScreenPx,
  outputPortCenterWorld,
} from "../../domain/canvas-connector/index";
import type { CanvasConnectorProfile } from "../../domain/canvas-connector/index";
import type { PortLayoutRegion } from "../../domain/canvas-connector/geometry/portAnchor";
import type { CanvasViewport } from "../../index";

export type CanvasLinkDragPreviewProps = {
  /** 拖线状态；null 时不渲染 */
  linkDrag: {
    fromNodeId: string;
    pointerWorld: { x: number; y: number };
  } | null;
  viewport: CanvasViewport;
  /** 节点世界坐标 */
  positionById: ReadonlyMap<string, { x: number; y: number }>;
  /** 画布根元素 ref */
  rootRef: React.RefObject<HTMLDivElement | null>;
  /**
   * 世界→屏幕偏移（storyboard 模式）。
   * 返回 { offsetX, offsetY } 使得 screenX = worldX * scale + offsetX。
   * 与 worldToScreen 二选一。
   */
  getWorldTransform?: () => { offsetX: number; offsetY: number };
  /**
   * 世界→屏幕坐标转换（segment 模式）。
   * 直接将世界坐标转为屏幕坐标。
   * 与 getWorldTransform 二选一。
   */
  worldToScreen?: (wx: number, wy: number) => { x: number; y: number };
  /** from 节点的 profile */
  fromProfile: CanvasConnectorProfile;
  /** from 节点尺寸（fallback） */
  fromNodeFallback?: { width: number; height: number };
  /** from 端口分布区域（片段场景带等） */
  fromPortLayout?: PortLayoutRegion;
  /** 输出口额外 X 偏移（来自 profile.outputEdgeAnchorExtraX） */
  outputExtraX?: number;
};

export function CanvasLinkDragPreview({
  linkDrag,
  viewport,
  positionById,
  rootRef,
  getWorldTransform,
  worldToScreen,
  fromProfile,
  fromNodeFallback,
  fromPortLayout,
  outputExtraX,
}: CanvasLinkDragPreviewProps) {
  const pathRef = useRef<SVGPathElement | null>(null);
  const dragRef = useRef(linkDrag);
  dragRef.current = linkDrag;

  const host = rootRef.current;
  const scale = viewport.scale;
  const fromPos = linkDrag ? positionById.get(linkDrag.fromNodeId) : undefined;
  const fw = fromNodeFallback?.width ?? 0;
  const fh = fromNodeFallback?.height ?? 0;
  const profileWithExtra = outputExtraX != null
    ? {
        ...fromProfile,
        portGeometry: {
          ...fromProfile.portGeometry,
          outputEdgeAnchorExtraX: outputExtraX,
        },
      }
    : fromProfile;
  const fromCenter = fromPos
    ? outputPortCenterWorld({
        nodeX: fromPos.x,
        nodeY: fromPos.y,
        nodeWidth: fw,
        nodeHeight: fh,
        profile: profileWithExtra,
        layout: fromPortLayout,
      })
    : null;

  useEffect(() => {
    if (!linkDrag || !host || !fromCenter) return;
    let raf = 0;
    const tick = () => {
      const drag = dragRef.current;
      const pathEl = pathRef.current;
      if (drag && pathEl && fromCenter) {
        let x0 = 0;
        let y0 = 0;
        let x1 = 0;
        let y1 = 0;
        let ok = false;
        if (worldToScreen) {
          const s = worldToScreen(fromCenter.x, fromCenter.y);
          const end = worldToScreen(drag.pointerWorld.x, drag.pointerWorld.y);
          x0 = s.x;
          y0 = s.y;
          x1 = end.x;
          y1 = end.y;
          ok = true;
        } else if (getWorldTransform) {
          const { offsetX, offsetY } = getWorldTransform();
          x0 = fromCenter.x * scale + offsetX;
          y0 = fromCenter.y * scale + offsetY;
          x1 = drag.pointerWorld.x * scale + offsetX;
          y1 = drag.pointerWorld.y * scale + offsetY;
          ok = true;
        }
        if (ok) {
          const { pathD } = buildPortStubBezierPath(
            x0,
            y0,
            x1,
            y1,
            EDGE_PORT_STUB_PX * scale,
            CONTROL_OFFSET_MIN * scale,
          );
          pathEl.setAttribute("d", pathD);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [
    linkDrag,
    host,
    scale,
    fromCenter,
    worldToScreen,
    getWorldTransform,
  ]);

  if (!linkDrag || !host || !fromPos || !fromCenter) return null;

  return (
    <svg
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 10001,
      }}
      aria-hidden
    >
      <path
        ref={pathRef}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={edgeStrokeScreenPx(EDGE_VISIBLE_WIDTH_PX, scale)}
        strokeLinecap="round"
        strokeDasharray={LINK_PREVIEW_DASH}
      />
    </svg>
  );
}
