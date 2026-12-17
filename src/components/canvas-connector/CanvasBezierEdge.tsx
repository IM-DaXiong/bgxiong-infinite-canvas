/**
 * 贝塞尔连线渲染组件（§4.3 · 冻结）
 *
 * 职责：InfiniteCanvas renderEdge 唯一实现；透明命中层 + 可见路径。
 * 上游：domain/canvas-connector computeEdgeWorldBezier。
 * 下游：业务画布 renderEdge 回调。
 *
 * INV-LINK-UI-02：世界坐标贝塞尔端点仅来自 computeEdgeWorldBezier。
 * INV-LINK-UI-08：边命中层 strokeWidth={EDGE_HIT_WIDTH_PX/scale} 与 data-edge-hit 全画布一致；可见线 pointerEvents none。
 * INV-LINK-HIT-01：blockTargetHit 仅 selected 时关命中。
 * INV-LINK-EDGE-BADGE：运动层由 showSubmitBadge 控制，badge 仅决定序号胶囊（≠ stroke selected / promote）。
 * INV-13~18：rAF 默认游走；pause 仅 hover/drag；禁 SMIL。
 * INV-19~22：远距 resolveCanvasEdgeChromeTier strokeOnly 不挂 overlay（停 rAF）。
 */

import React, { useCallback, useSyncExternalStore } from "react";
import type { PortVisualStore } from "../../domain/canvas-connector/portVisualStore";
import {
  computeEdgeWorldBezier, DATA_ATTR_EDGE_HIT, EDGE_HIT_WIDTH_PX,
  EDGE_VISIBLE_WIDTH_PX, EDGE_SELECTED_WIDTH_PX, EDGE_COLORS,
  edgeStrokeWorldPx,
} from "../../domain/canvas-connector/index";
import type { CanvasConnectorProfile } from "../../domain/canvas-connector/index";
import type { PortLayoutRegion } from "../../domain/canvas-connector/geometry/portAnchor";
import type { CanvasEdge } from "../../index";
import { useInputPortExpansion } from "./inputClusterMotion";
import { CanvasEdgeFlowOverlay } from "./CanvasEdgeFlowOverlay";

export type CanvasBezierEdgeProps = {
  edge: CanvasEdge;
  fromPosition: { x: number; y: number };
  toPosition: { x: number; y: number };
  scale: number;
  useViewportStrokeWidths?: boolean;
  fromNode?: { x: number; y: number; width: number; height: number };
  toNode?: { x: number; y: number; width: number; height: number };
  toPortIndex: number;
  visibleInputPortCount: number;
  fromProfile: CanvasConnectorProfile;
  toProfile: CanvasConnectorProfile;
  selected: boolean;
  /** Tests without a store may pass a boolean; production uses visualStore. */
  fromActive?: boolean;
  visualStore?: PortVisualStore;
  /**
   * INV-LINK-HIT-01：仅选中/promoted（over 层）时关闭命中，避免挡住目标输入口 detach。
   * 未选中 under 层不得因此关掉 data-edge-hit。
   */
  blockTargetHit?: boolean;
  fromPortLayout?: PortLayoutRegion;
  toPortLayout?: PortLayoutRegion;
  toPortCenterYOffset?: number;
  onSelect?: (edgeId: string) => void;
  /** 显式选边或两端框选时显示运动层；省略时跟随 selected，不能把 incident promote 当作选边。 */
  showSubmitBadge?: boolean;
  badgeLabel?: string | null;
};


export function CanvasBezierEdge({
  edge,
  fromPosition,
  toPosition,
  scale,
  useViewportStrokeWidths,
  fromNode,
  toNode,
  toPortIndex,
  visibleInputPortCount,
  fromProfile,
  toProfile,
  selected,
  fromActive: fromActiveProp = false,
  visualStore,
  blockTargetHit = false,
  fromPortLayout,
  toPortLayout,
  toPortCenterYOffset,
  onSelect,
  showSubmitBadge = selected,
  badgeLabel = null,
}: CanvasBezierEdgeProps) {
  // InfiniteCanvas SVG 使用 contentBounds 相对坐标；fromPosition/toPosition 已是相对坐标，
  // fromNode/toNode 仅提供 width/height（x/y 为世界绝对坐标，不可用于 pathD）。
  const from = {
    x: fromPosition.x,
    y: fromPosition.y,
    width: fromNode?.width ?? 0,
    height: fromNode?.height ?? 0,
  };
  const to = {
    x: toPosition.x,
    y: toPosition.y,
    width: toNode?.width ?? 0,
    height: toNode?.height ?? 0,
  };

  const inputPortExpansion = useInputPortExpansion(visualStore, edge.toNodeId, visibleInputPortCount);
  const bezier = computeEdgeWorldBezier({
    inputPortExpansion,
    fromNode: from,
    toNode: to,
    fromProfile,
    toProfile,
    toPortIndex,
    visibleInputPortCount,
    scale,
    fromPortLayout,
    toPortLayout,
    toPortCenterYOffset,
  });

  const { pathD } = bezier;
  const safeScale = Math.max(scale, 0.001);
  const hitWidth = EDGE_HIT_WIDTH_PX / safeScale;
  const visibleWidth = edgeStrokeWorldPx(
    selected ? EDGE_SELECTED_WIDTH_PX : EDGE_VISIBLE_WIDTH_PX,
    scale,
  );

  const subscribeVisual = useCallback(
    (onStoreChange: () => void) =>
      visualStore ? visualStore.subscribeNode(edge.fromNodeId, onStoreChange) : () => {},
    [visualStore, edge.fromNodeId],
  );
  const liveVisual = useSyncExternalStore(
    subscribeVisual,
    () => visualStore?.getSnapshot() ?? null,
    () => visualStore?.getSnapshot() ?? null,
  );
  const fromActive = visualStore
    ? liveVisual?.connectFromNodeId === edge.fromNodeId && !liveVisual.detachedEdgeId
    : fromActiveProp;
  const duplicate = liveVisual?.duplicateEdgeIds?.includes(edge.id) ?? false;
  const handleEdgeSelect = (ev: React.MouseEvent | React.PointerEvent) => {
    ev.stopPropagation();
    onSelect?.(edge.id);
  };

  // 未选中边默认在节点下方；选中/框选边由 InfiniteCanvas promoted 层负责（INV-LINK-LAYER）。
  const dragOrDetachBlocked =
    fromActive || (visualStore != null && liveVisual?.detachedEdgeId === edge.id);
  const hitPointerEventsBlocked =
    dragOrDetachBlocked || (selected && blockTargetHit);

  const label = typeof edge.label === "string" ? edge.label.trim() : "";

  return (
    <g>
      {label ? <title>{label}</title> : null}
      <path
        {...{ [DATA_ATTR_EDGE_HIT]: "true" }}
        d={pathD}
        fill="none"
        stroke="transparent"
        strokeWidth={hitWidth}
        strokeLinecap="round"
        style={{
          strokeWidth: useViewportStrokeWidths ? "var(--ic-edge-hit-width)" : undefined,
          pointerEvents: hitPointerEventsBlocked ? "none" : "stroke",
          cursor: hitPointerEventsBlocked ? "default" : "pointer",
        }}
        onPointerDown={!hitPointerEventsBlocked ? handleEdgeSelect : undefined}
        onClick={!hitPointerEventsBlocked ? handleEdgeSelect : undefined}
      />
      <path
        d={pathD}
        fill="none"
        stroke={
          duplicate ? "#fbbf24" : selected
            ? EDGE_COLORS.strokeSelected
            : fromActive
              ? EDGE_COLORS.strokeActiveFrom
              : EDGE_COLORS.strokeDefault
        }
        data-duplicate-feedback={duplicate || undefined}
        strokeWidth={duplicate ? edgeStrokeWorldPx(EDGE_SELECTED_WIDTH_PX + 2, scale) : visibleWidth}
        strokeLinecap="round"
        style={{
          strokeWidth: useViewportStrokeWidths
            ? duplicate ? "var(--ic-edge-duplicate-width)" : selected ? "var(--ic-edge-selected-width)" : "var(--ic-edge-visible-width)"
            : undefined,
          pointerEvents: "none",
          cursor: selected ? "default" : "pointer",
        }}
      />
      <CanvasEdgeFlowOverlay
        active={showSubmitBadge}
        pathD={pathD}
        endpoints={bezier}
        edgeId={edge.id}
        scale={scale}
        badgeLabel={badgeLabel}
      />
    </g>
  );
}
