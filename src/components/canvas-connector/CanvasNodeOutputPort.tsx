/**
 * 输出端口圆点组件（§4.2 · 冻结）
 */

import React, { useCallback, useState, useSyncExternalStore } from "react";
import type { PortVisualStore } from "../../domain/canvas-connector/portVisualStore";
import {
  DATA_ATTR_PORT,
  DATA_ATTR_OUTPUT_PORT,
  DATA_ATTR_NODE_ID,
  DATA_ATTR_PORT_ENABLED,
} from "../../domain/canvas-connector/index";
import { getOutputPortStyle } from "./portVisualState";
import type { PortSizingMode } from "../../domain/canvas-connector/index";

export type CanvasNodeOutputPortProps = {
  nodeId: string;
  nodeWidth: number;
  nodeHeight: number;
  /** 与 CanvasConnectorProfile.portReferenceMinDimensionPx 同源 */
  portReferenceMinDimensionPx: number;
  isConnectSourceActive?: boolean;
  visualStore?: PortVisualStore;
  enabled: boolean;
  hasOutgoingEdge?: boolean;
  isNodeSelected?: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onClick: (e: React.MouseEvent) => void;
  anchorTopPx?: number;
  /** 锚点以下区域高度（片段参考图出边等） */
  layoutHeight?: number;
  title?: string;
  titleIdle?: string;
  titleActive?: string;
  /** InfiniteCanvas viewport.scale；端口 screen-constant 时反缩放 */
  viewportScale?: number;
  portSizingMode?: PortSizingMode;
};

export function CanvasNodeOutputPort({
  nodeId,
  nodeWidth,
  nodeHeight,
  portReferenceMinDimensionPx,
  isConnectSourceActive,
  visualStore,
  enabled,
  hasOutgoingEdge,
  isNodeSelected,
  onPointerDown,
  onClick,
  anchorTopPx,
  layoutHeight,
  title,
  titleIdle,
  titleActive,
  viewportScale = 1,
  portSizingMode = "nodeScaled",
}: CanvasNodeOutputPortProps) {
  const [pointerHovered, setPointerHovered] = useState(false);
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
  const sourceActive = visualStore
    ? liveVisual?.connectFromNodeId === nodeId
    : Boolean(isConnectSourceActive);
  const style = getOutputPortStyle({
    nodeWidth,
    nodeHeight,
    portReferenceMinDimensionPx,
    viewportScale,
    portSizingMode,
    isActive: sourceActive,
    hasOutgoingEdge,
    pointerHovered,
    isNodeSelected,
    disabled: !enabled,
    anchorTopPx,
    layoutHeight,
  });

  return (
    <button
      type="button"
      {...{
        [DATA_ATTR_PORT]: "true",
        [DATA_ATTR_OUTPUT_PORT]: "true",
        [DATA_ATTR_NODE_ID]: nodeId,
        [DATA_ATTR_PORT_ENABLED]: enabled ? "true" : "false",
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onPointerDown(e);
      }}
      onMouseDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (!enabled) return;
        onClick(e);
      }}
      onMouseEnter={() => setPointerHovered(true)}
      onMouseLeave={() => setPointerHovered(false)}
      title={title ?? (sourceActive ? titleActive ?? titleIdle : titleIdle)}
      style={style}
    />
  );
}
