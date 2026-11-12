/**
 * 无限画布瓦片 chrome · 瓦片根容器（ui/src/infinite-canvas/canvas-chrome/CanvasNodeTileRoot.tsx）
 *
 * 统一 hover 事件绑定 + data-node-tile / data-canvas-node DOM 契约。
 * 不渲染边框（边框在 Shell 或 CanvasTileBorderOverlay）。
 */
import type { HTMLAttributes, ReactNode } from "react";

export type CanvasNodeTileRootProps = {
  nodeId: string;
  hovered: boolean;
  tileRootHandlers: {
    onMouseEnter: () => void;
    onMouseLeave: (e: React.MouseEvent<HTMLElement>) => void;
  };
  onContextMenu?: (e: React.MouseEvent) => void;
  children: ReactNode;
  style?: React.CSSProperties;
  className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "style" | "className">;

export function CanvasNodeTileRoot({
  nodeId,
  hovered: _hovered,
  tileRootHandlers,
  onContextMenu,
  children,
  style,
  className,
  ...rest
}: CanvasNodeTileRootProps) {
  return (
    <div
      data-node-tile="true"
      onMouseEnter={tileRootHandlers.onMouseEnter}
      onMouseLeave={tileRootHandlers.onMouseLeave}
      onContextMenu={onContextMenu}
      className={className}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        overflow: "visible",
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}
