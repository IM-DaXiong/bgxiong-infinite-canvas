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

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PortVisualStore } from "../../domain/canvas-connector/portVisualStore";
import {
  DATA_ATTR_PORT,
  DATA_ATTR_INPUT_PORT,
  DATA_ATTR_NODE_ID,
  DATA_ATTR_PORT_INDEX,
  DATA_ATTR_PORT_ENABLED,
  INPUT_PORT_CLUSTER_MIN_COUNT,
  INPUT_PORT_CLUSTER_LEAVE_DELAY_MS,
  INPUT_PORT_SIZE_PX,
  resolvePortWorldDiameter,
  type PortSizingMode,
} from "../../domain/canvas-connector/index";
import {
  getInputPortClusterStyles,
  getInputPortSingleRingStyle,
  getInputPortStyle,
  type PortInteractionVisual,
} from "./portVisualState";
import { INPUT_PORT_CLUSTER_DURATION_MS } from "../../domain/canvas-connector/visual/tokens";
import { useInputPortExpansion } from "./inputClusterMotion";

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
  /** 达到该端口数及以上时启用闲置集合收拢（默认 3，即超过 2 个端口） */
  collapseThreshold?: number;
};

function CanvasNodeInputPortButton({
  nodeId,
  portIndex,
  occupied,
  isHoveredWhilePending,
  portConnectDisabled,
  title,
  styleParams,
  worldDiameter,
  collapsed,
  onPortPointerDown,
  onPortClick,
  onClusterKeepAlive,
  onClusterScheduleLeave,
}: {
  nodeId: string;
  portIndex: number;
  occupied: boolean;
  isHoveredWhilePending: boolean;
  portConnectDisabled: boolean;
  title?: string;
  styleParams: Omit<
    Parameters<typeof getInputPortStyle>[0],
    | "occupied"
    | "isHoveredWhilePending"
    | "pointerHovered"
    | "disabled"
    | "portIndex"
    | "collapsed"
  >;
  worldDiameter: number;
  collapsed?: boolean;
  onPortPointerDown: (e: React.PointerEvent, portIndex: number) => void;
  onPortClick: (e: React.MouseEvent, portIndex: number) => void;
  onClusterKeepAlive?: () => void;
  onClusterScheduleLeave?: () => void;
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
      onMouseEnter={() => {
        setPointerHovered(true);
        onClusterKeepAlive?.();
      }}
      onMouseLeave={() => {
        setPointerHovered(false);
        onClusterScheduleLeave?.();
      }}
      title={title}
      style={getInputPortStyle({
        ...styleParams,
        portIndex,
        occupied,
        isHoveredWhilePending,
        pointerHovered,
        disabled: portConnectDisabled,
        collapsed,
      })}
    >
      <span
        aria-hidden="true"
        data-canvas-input-port-ring="single"
        style={getInputPortSingleRingStyle({
          worldDiameter,
          occupied,
          isHoveredWhilePending,
          isNodeSelected: styleParams.isNodeSelected,
        })}
      />
    </button>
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
  collapseThreshold = INPUT_PORT_CLUSTER_MIN_COUNT,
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
  const disabled = Boolean(visual.disabled);
  const connectFrom = visualStore ? liveVisual?.connectFromNodeId : visual.connectFromNodeId;
  const hoverPort = visualStore ? liveVisual?.hoverPort : visual.hoverPort;
  const hoverNodeId = visualStore ? liveVisual?.hoverNodeId ?? null : null;
  const detachedToNodeId = visualStore ? liveVisual?.detachedToNodeId ?? null : null;

  const isCollapsible = visibleCount >= collapseThreshold;
  const [hotspotHovered, setHotspotHovered] = useState(false);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelLeaveTimer = useCallback(() => {
    if (leaveTimerRef.current !== null) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const keepHotspotAlive = useCallback(() => {
    cancelLeaveTimer();
    setHotspotHovered(true);
  }, [cancelLeaveTimer]);

  const scheduleHotspotLeave = useCallback(() => {
    cancelLeaveTimer();
    leaveTimerRef.current = setTimeout(() => {
      leaveTimerRef.current = null;
      setHotspotHovered(false);
    }, INPUT_PORT_CLUSTER_LEAVE_DELAY_MS);
  }, [cancelLeaveTimer]);

  useEffect(() => () => cancelLeaveTimer(), [cancelLeaveTimer]);

  useEffect(() => {
    if (!isCollapsible) {
      cancelLeaveTimer();
      setHotspotHovered(false);
    }
  }, [isCollapsible, cancelLeaveTimer]);

  const isLinkConnectableTarget =
    !!connectFrom &&
    connectFrom !== nodeId &&
    !disabled &&
    (hoverNodeId === nodeId || hoverPort?.nodeId === nodeId);

  const isDetachingFromThisNode = !!detachedToNodeId && detachedToNodeId === nodeId;

  // Detach drag holds pointer capture; clear stale hotspotHovered so releasing in blank space collapses cleanly.
  useEffect(() => {
    if (isDetachingFromThisNode) {
      cancelLeaveTimer();
      setHotspotHovered(false);
    }
  }, [isDetachingFromThisNode, cancelLeaveTimer]);

  const isExpanded =
    !isCollapsible || hotspotHovered || isLinkConnectableTarget || isDetachingFromThisNode;
  const isCollapsed = isCollapsible && !isExpanded;

  const resolvedAnchorTop = anchorTopPx ?? 0;
  const clusterState = !isCollapsible ? "single" : isCollapsed ? "collapsed" : "expanded";
  const clusterRef = useRef<HTMLDivElement>(null);
  const inputPortExpansion = useInputPortExpansion(visualStore, nodeId, visibleCount, clusterState, clusterRef);
  const geomNodeHeight =
    fullNodeHeight ?? (resolvedAnchorTop > 0 ? resolvedAnchorTop + nodeHeight : nodeHeight);

  const clusterStyles = isCollapsible
    ? getInputPortClusterStyles({
        visibleCount,
        nodeWidth,
        nodeHeight,
        portReferenceMinDimensionPx,
        viewportScale,
        portSizingMode,
        hasOccupied: occupiedPortIndices.size > 0,
        isNodeSelected,
        disabled,
        collapsed: isCollapsed,
        inputPortExpansion,
        anchorTopPx,
        fullNodeHeight,
      })
    : null;

  const worldDiameter = clusterStyles?.worldDiameter ?? resolvePortWorldDiameter(
    INPUT_PORT_SIZE_PX, nodeWidth, geomNodeHeight, portReferenceMinDimensionPx, viewportScale, portSizingMode,
  );

  return (
    <div
      ref={clusterRef}
      data-canvas-input-port-cluster={clusterState}
      data-canvas-input-port-count={String(visibleCount)}
      style={{
        "--ic-input-duration": `${INPUT_PORT_CLUSTER_DURATION_MS}ms`,
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      } as React.CSSProperties}
    >
      {isCollapsible && clusterStyles ? (
        <>
          <div
            data-canvas-input-port-strip="true"
            onMouseEnter={keepHotspotAlive}
            onMouseLeave={scheduleHotspotLeave}
            style={clusterStyles.strip}
          />
          <div
            data-canvas-input-port-cluster-trigger="true"
            data-canvas-node-id={nodeId}
            onMouseEnter={keepHotspotAlive}
            onPointerDown={(e) => {
              if (!isCollapsed) return;
              e.stopPropagation();
              keepHotspotAlive();
            }}
            style={clusterStyles.trigger}
          >
            <span
              aria-hidden="true"
              data-canvas-input-port-cluster-core="true"
              style={clusterStyles.core}
            />
            {clusterStyles.rings.map((ringStyle, ringIdx) => (
              <span
                key={`ring-${ringIdx}`}
                aria-hidden="true"
                data-canvas-input-port-ring={`cluster-${ringIdx + 1}`}
                style={ringStyle}
              />
            ))}
          </div>
        </>
      ) : null}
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
            worldDiameter={worldDiameter}
            collapsed={isCollapsible ? isCollapsed : undefined}
            styleParams={{
              visibleCount,
              inputPortExpansion,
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
            onClusterKeepAlive={isCollapsible ? keepHotspotAlive : undefined}
            onClusterScheduleLeave={isCollapsible ? scheduleHotspotLeave : undefined}
          />
        );
      })}
    </div>
  );
}
