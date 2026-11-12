/**
 * 输入端口圆点组件（§4.1 · 冻结）
 *
 * 职责：按当前渲染尺寸定位 N 个输入端口，带 data-canvas-* 属性。
 * visibleCount/占口来自 Rust；圆心与边共用 portAnchor → geometryMirror。
 * 禁止用上次 IPC 的绝对 portYs 覆盖 resize 中的实时几何。
 * 上游：domain/canvas-connector portDomContract、visual tokens。
 * 下游：业务画布节点组件。
 *
 * INV-LINK-UI-01：业务文件禁止 inline 圆点 DOM。
 * INV-LINK-UI-04：DOM 契约唯一。
 */

import React, { useCallback, useState, useSyncExternalStore } from "react";
import type { PortVisualStore } from "../../domain/canvas-connector/portVisualStore";
import {
  DATA_ATTR_PORT,
  DATA_ATTR_INPUT_PORT,
  DATA_ATTR_NODE_ID,
  DATA_ATTR_PORT_INDEX,
  DATA_ATTR_PORT_ENABLED,
} from "../../domain/canvas-connector/index";
import { getInputPortStyle, type PortInteractionVisual } from "./portVisualState";
import type { PortSizingMode } from "../../domain/canvas-connector/index";

export type CanvasNodeInputPortsProps = {
  nodeId: string;
  nodeWidth: number;
  nodeHeight: number;
  /** 与 CanvasConnectorProfile.portReferenceMinDimensionPx 同源 */
  portReferenceMinDimensionPx: number;
  visibleCount: number;
  /** 已占用的端口索引集合 */
  occupiedPortIndices: ReadonlySet<number>;
  visual: PortInteractionVisual;
  /** Per-node visual store — hover/source without host renderNode churn */
  visualStore?: PortVisualStore;
  onPortPointerDown: (e: React.PointerEvent, portIndex: number) => void;
  onPortClick: (e: React.MouseEvent, portIndex: number) => void;
  isNodeSelected?: boolean;
  /** 端口锚点距瓦片顶部的偏移（如片段场景带高度） */
  anchorTopPx?: number;
  /** 场景带等：端口 Y 分布用全节点高，直径仍 screen-constant */
  fullNodeHeight?: number;
  /** 可选：a11y title 生成器；hasPending 来自 liveVisual，禁止父级裸读 store */
  titleForPort?: (portIndex: number, occupied: boolean, hasPending: boolean) => string;
  /** InfiniteCanvas viewport.scale；端口屏幕尺寸恒定 */
  viewportScale?: number;
  portSizingMode?: PortSizingMode;
};

function CanvasNodeInputPortButton({
  nodeId,
  portIndex,
  occupied,
  isHoveredWhilePending,
  portConnectDisabled,
  title,
  styleParams,
  onPortPointerDown,
  onPortClick,
}: {
  nodeId: string;
  portIndex: number;
  occupied: boolean;
  isHoveredWhilePending: boolean;
  portConnectDisabled: boolean;
  title?: string;
  styleParams: Omit<
    Parameters<typeof getInputPortStyle>[0],
    "occupied" | "isHoveredWhilePending" | "pointerHovered" | "disabled" | "portIndex"
  >;
  onPortPointerDown: (e: React.PointerEvent, portIndex: number) => void;
  onPortClick: (e: React.MouseEvent, portIndex: number) => void;
}) {
  const [pointerHovered, setPointerHovered] = useState(false);

  return (
    <button
      type="button"
      {...{
        [DATA_ATTR_PORT]: "true",
        [DATA_ATTR_INPUT_PORT]: "true",
        [DATA_ATTR_NODE_ID]: nodeId,
        [DATA_ATTR_PORT_INDEX]: String(portIndex),
        [DATA_ATTR_PORT_ENABLED]: portConnectDisabled ? "false" : "true",
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onPortPointerDown(e, portIndex);
      }}
      onMouseDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (portConnectDisabled) return;
        onPortClick(e, portIndex);
      }}
      onMouseEnter={() => setPointerHovered(true)}
      onMouseLeave={() => setPointerHovered(false)}
      title={title}
      style={getInputPortStyle({
        ...styleParams,
        portIndex,
        occupied,
        isHoveredWhilePending,
        pointerHovered,
        disabled: portConnectDisabled,
      })}
    />
  );
}

export function CanvasNodeInputPorts({
  nodeId,
  nodeWidth,
  nodeHeight,
  portReferenceMinDimensionPx,
  visibleCount,
  occupiedPortIndices,
  visual,
  visualStore,
  onPortPointerDown,
  onPortClick,
  isNodeSelected,
  anchorTopPx,
  fullNodeHeight,
  titleForPort,
  viewportScale = 1,
  portSizingMode = "nodeScaled",
}: CanvasNodeInputPortsProps) {
  const subscribeVisual = useCallback(
    (onStoreChange: () => void) =>
      visualStore ? visualStore.subscribeNode(nodeId, onStoreChange) : () => {},
    [visualStore, nodeId],
  );
  const liveVisual = useSyncExternalStore(
    subscribeVisual,
    () => visualStore?.getSnapshot() ?? null,
    () => visualStore?.getSnapshot() ?? null,
  );
  const disabled = visual.disabled;
  const connectFrom = visualStore ? liveVisual?.connectFromNodeId : visual.connectFromNodeId;
  const hoverPort = visualStore ? liveVisual?.hoverPort : visual.hoverPort;

  return (
    <>
      {Array.from({ length: visibleCount }).map((_, pidx) => {
        const occupied = occupiedPortIndices.has(pidx);
        const isHoveredWhilePending =
          !!connectFrom &&
          hoverPort?.nodeId === nodeId &&
          hoverPort?.portIndex === pidx;

        const portConnectDisabled = disabled && !occupied;

        return (
          <CanvasNodeInputPortButton
            key={`in-${nodeId}-${pidx}`}
            nodeId={nodeId}
            portIndex={pidx}
            occupied={occupied}
            isHoveredWhilePending={isHoveredWhilePending}
            portConnectDisabled={!!portConnectDisabled}
            title={titleForPort?.(pidx, occupied, !!connectFrom)}
            styleParams={{
              visibleCount,
              nodeWidth,
              nodeHeight,
              portReferenceMinDimensionPx,
              viewportScale,
              portSizingMode,
              isNodeSelected,
              anchorTopPx,
              fullNodeHeight,
            }}
            onPortPointerDown={onPortPointerDown}
            onPortClick={onPortClick}
          />
        );
      })}
    </>
  );
}
