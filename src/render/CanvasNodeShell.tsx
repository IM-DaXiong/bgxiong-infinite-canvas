/**
 * CanvasNodeShell — 单节点 DOM 包装 + memo（K7.3 性能）
 *
 * compare 基于几何/交互态 + renderNode 身份；node.data 引用不参与比较。
 * Host 将占口/连线等视觉态放在 renderNode 闭包内时，边集变化须重建 renderNode。
 */

import { memo, useContext, useMemo, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import type {
  CanvasNode,
  CanvasNodeDetailTier,
  CanvasNodeSilhouetteContextMenuEvent,
  CanvasNodeSilhouetteVm,
  CanvasTileResizeMode,
  NodeRenderProps,
} from '../types';
import {
  CANVAS_PERF_CONTENT_VISIBILITY,
  CANVAS_PERF_MULTI_DRAG_WILL_CHANGE,
} from '../constants';
import { CanvasNodeBusyBusContext } from './canvasNodeBusyBus';
import { CanvasNodeSilhouette } from './CanvasNodeSilhouette';
import { flashCanvasNode } from '../canvas-chrome/flashCanvasNode';
import { CANVAS_NODE_SILHOUETTE_MICRO_CSS_PX, computeProjectedCssMaxEdgePx } from './canvasNodeDetailTier';

/** 片段画布 inline video 瓦片：node.data.videoTilePreview 投影 SSOT */
function nodeHasInlineVideoPreview(node: CanvasNode<unknown>): boolean {
  const data = node.data as Record<string, unknown> | null;
  const preview = data?.videoTilePreview as { previewSrc?: string } | undefined;
  return Boolean(preview?.previewSrc?.trim());
}

export interface CanvasNodeShellProps<T> {
  node: CanvasNode<T>;
  relX: number;
  relY: number;
  nodeWidth: number;
  nodeHeight: number;
  isSel: boolean;
  isDrag: boolean;
  /** 多选拖等：dragPositions 中有条目但 draggingId 可能仅指向主节点 */
  isDragParticipant: boolean;
  /** Rank within the node layer's stacking context; never reorder media DOM to raise it. */
  stackOrder?: number;
  isThisResizing: boolean;
  /** INV-CANVAS-TILE-RESET：门闩期间允许 width/height transition */
  isSizeAnimating?: boolean;
  scale: number;
  inViewport: boolean;
  isMiddlePanning: boolean;
  isMarqueeActive: boolean;
  placeholder: boolean;
  /** INV-IC-DETAIL：缺省 content，现有单测可不传 */
  detailTier?: CanvasNodeDetailTier;
  silhouetteVm?: CanvasNodeSilhouetteVm;
  onSilhouetteNodeContextMenu?: (event: CanvasNodeSilhouetteContextMenuEvent) => void;
  renderNode: (props: NodeRenderProps<T>) => ReactNode;
  renderPlaceholder?: (node: CanvasNode<T>, isNew: boolean) => ReactNode;
  resolveNodeSilhouetteVm?: (node: CanvasNode<T>) => CanvasNodeSilhouetteVm;
  startResize: (nodeId: string, e: React.PointerEvent, mode?: CanvasTileResizeMode) => void;
}

function sameShellScale<T>(prev: CanvasNodeShellProps<T>, next: CanvasNodeShellProps<T>): boolean {
  if (prev.scale === next.scale) return true;
  // A micro silhouette has only a capped world-space border and a solid fill.
  const maxScale = Math.max(prev.scale, next.scale);
  return prev.detailTier === "silhouette" && next.detailTier === "silhouette"
    && !prev.placeholder && !next.placeholder && !!prev.silhouetteVm && !!next.silhouetteVm
    && prev.scale > 0 && next.scale > 0 && maxScale <= 1
    && computeProjectedCssMaxEdgePx(next.nodeWidth, next.nodeHeight, maxScale)
      < CANVAS_NODE_SILHOUETTE_MICRO_CSS_PX;
}

function shellPropsEqual<T>(prev: CanvasNodeShellProps<T>, next: CanvasNodeShellProps<T>): boolean {
  return (
    prev.node.id === next.node.id
    && prev.relX === next.relX
    && prev.relY === next.relY
    && prev.nodeWidth === next.nodeWidth
    && prev.nodeHeight === next.nodeHeight
    && prev.isSel === next.isSel
    && prev.isDrag === next.isDrag
    && prev.isDragParticipant === next.isDragParticipant
    && prev.stackOrder === next.stackOrder
    && prev.isThisResizing === next.isThisResizing
    && (prev.isSizeAnimating ?? false) === (next.isSizeAnimating ?? false)
    && sameShellScale(prev, next)
    && prev.inViewport === next.inViewport
    && prev.isMiddlePanning === next.isMiddlePanning
    && prev.isMarqueeActive === next.isMarqueeActive
    && prev.placeholder === next.placeholder
    && (prev.detailTier ?? "content") === (next.detailTier ?? "content")
    && prev.silhouetteVm?.kind === next.silhouetteVm?.kind
    && prev.silhouetteVm?.label === next.silhouetteVm?.label
    && prev.silhouetteVm?.status === next.silhouetteVm?.status
    && prev.onSilhouetteNodeContextMenu === next.onSilhouetteNodeContextMenu
    && prev.node === next.node
    && prev.renderNode === next.renderNode
  );
}

/** 供单测断言 memo 契约（INV-IC-SHELL-MEMO-01） */
export { shellPropsEqual };

function CanvasNodeShellInner<T>({
  node,
  relX,
  relY,
  nodeWidth,
  nodeHeight,
  isSel,
  isDrag,
  isDragParticipant,
  stackOrder,
  isThisResizing,
  isSizeAnimating = false,
  scale,
  inViewport,
  isMiddlePanning,
  isMarqueeActive,
  placeholder,
  detailTier = "content",
  silhouetteVm,
  onSilhouetteNodeContextMenu,
  renderNode,
  renderPlaceholder,
  resolveNodeSilhouetteVm,
  startResize,
}: CanvasNodeShellProps<T>) {
  const busyBus = useContext(CanvasNodeBusyBusContext);
  const busyRev = useSyncExternalStore(
    (onStoreChange) => (busyBus ? busyBus.subscribe(node.id, onStoreChange) : () => {}),
    () => (busyBus ? busyBus.getSnapshot(node.id) : 0),
    () => 0,
  );
  const skipDragWillChange = nodeHasInlineVideoPreview(node);
  const liveSilhouette = useMemo(() => {
    if (detailTier !== "silhouette" || !resolveNodeSilhouetteVm) return silhouetteVm;
    // Layer 已按本帧解析过 silhouetteVm；只有本 tile 的 busy 总线变更（busyRev>0）才需重读，避免每帧双解析。
    if (busyRev === 0) return silhouetteVm;
    return resolveNodeSilhouetteVm(node) ?? silhouetteVm;
  }, [busyRev, detailTier, node, resolveNodeSilhouetteVm, silhouetteVm]);
  const showSilhouette = !placeholder && detailTier === "silhouette" && liveSilhouette != null;

  const onContextMenu = showSilhouette
    ? (e: MouseEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        onSilhouetteNodeContextMenu?.({
          nodeId: node.id,
          clientX: e.clientX,
          clientY: e.clientY,
          nativeEvent: e.nativeEvent,
        });
      }
    : undefined;

  let inner: ReactNode;
  if (placeholder && renderPlaceholder) {
    inner = renderPlaceholder(node, true);
  } else if (showSilhouette) {
    inner = (
      <CanvasNodeSilhouette
        vm={liveSilhouette!}
        isSelected={isSel}
        scale={scale}
        projectedCssMaxEdgePx={computeProjectedCssMaxEdgePx(nodeWidth, nodeHeight, scale)}
      />
    );
  } else {
    inner = renderNode({
      node: nodeWidth === node.width && nodeHeight === node.height
        ? node
        : { ...node, width: nodeWidth, height: nodeHeight },
      isSelected: isSel,
      isDragging: isDragParticipant,
      isMiddlePanning,
      isMarqueeActive,
      scale,
      inViewport,
      isResizing: isThisResizing,
      startResize,
    });
  }

  return (
    <div
      data-canvas-node
      data-node-id={node.id}
      data-canvas-detail-tier={detailTier}
      data-canvas-size-animating={isSizeAnimating ? "true" : undefined}
      aria-selected={isSel}
      onContextMenu={onContextMenu}
      onPointerEnter={placeholder || isDrag || isDragParticipant || isThisResizing || isMiddlePanning || isMarqueeActive ? undefined : (event) => {
        if (event.pointerType !== "mouse" || event.currentTarget.querySelector("[data-canvas-group-frame]")) return;
        flashCanvasNode(event.currentTarget, scale, "hover");
      }}
      className={isDrag || isDragParticipant ? "ic-canvas-node--grabbing" : "ic-canvas-node--grab"}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${relX}px, ${relY}px, 0)`,
        width: nodeWidth,
        height: nodeHeight,
        ...(isSizeAnimating
          ? { transition: "width 240ms ease-out, height 240ms ease-out" }
          : {}),
        zIndex: stackOrder ?? (isDrag ? 10 : isSel ? 5 : 1),
        ...((isDrag || (CANVAS_PERF_MULTI_DRAG_WILL_CHANGE && isDragParticipant)) && !skipDragWillChange
          ? { willChange: 'transform' as const }
          : {}),
        ...(CANVAS_PERF_CONTENT_VISIBILITY && !inViewport && !isDrag && !isDragParticipant
          ? {
              contentVisibility: 'auto' as const,
              containIntrinsicSize: `${nodeWidth}px ${nodeHeight}px`,
            }
          : {}),
      }}
    >
      {inner}
    </div>
  );
}

export const CanvasNodeShell = memo(CanvasNodeShellInner, shellPropsEqual) as typeof CanvasNodeShellInner;
